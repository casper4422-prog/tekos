import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import type { Prisma } from '@prisma/client';
import { db } from '$lib/db';
import { notify } from '$lib/notify';
import { requireUser } from '$lib/auth';
import { intParam } from '$lib/params';

// Accept / decline straight from a notification. The notification itself is the
// source of truth: IDs come from its payload when present, otherwise they're
// looked up from the sender (actorUserId) — so older notifications that were
// created before the payload carried IDs still work.
export const POST: RequestHandler = async ({ params, request, locals }) => {
	const uid = requireUser(locals).id;
	const id = intParam(params.id);
	const { action } = await request.json().catch(() => ({}));
	if (action !== 'accept' && action !== 'decline') return json({ error: 'Unknown action' }, { status: 400 });

	const n = await db.notification.findFirst({ where: { id, userId: uid } });
	if (!n) return json({ error: 'Not found' }, { status: 404 });
	const p = (n.payload ?? {}) as Record<string, unknown>;
	if (p.resolved) return json({ error: `Already ${p.resolved}.` }, { status: 409 });

	const me = await db.user.findUnique({ where: { id: uid }, select: { nickname: true, discordName: true } });
	const myName = me?.nickname ?? me?.discordName ?? 'Unknown survivor';
	const gone = () => json({ error: 'This request is no longer pending.' }, { status: 410 });

	if (n.type === 'friend_request') {
		const fid = Number(p.friendshipId ?? p.requestId ?? 0) || undefined;
		const row = await db.friendship.findFirst({
			where: fid
				? { id: fid, friendUserId: uid, status: 'pending' }
				: { userId: n.actorUserId ?? -1, friendUserId: uid, status: 'pending' }
		});
		if (!row) return gone();
		if (action === 'accept') {
			await db.friendship.update({ where: { id: row.id }, data: { status: 'accepted' } });
			await notify(row.userId, uid, 'friend_accepted', { acceptedBy: myName });
		} else {
			await db.friendship.delete({ where: { id: row.id } });
		}
	} else if (n.type === 'tribe_join_request') {
		const rid = Number(p.requestId ?? p.joinRequestId ?? 0) || undefined;
		const adminOf = await db.tribeMembership.findMany({ where: { userId: uid, role: { in: ['owner', 'admin'] } }, select: { tribeId: true } });
		const tribeIds = adminOf.map(m => m.tribeId);
		if (!tribeIds.length) return json({ error: 'Only tribe owners and admins can answer join requests.' }, { status: 403 });
		const req = await db.tribeJoinRequest.findFirst({
			where: rid
				? { id: rid, tribeId: { in: tribeIds }, status: 'pending' }
				: { userId: n.actorUserId ?? -1, tribeId: { in: tribeIds }, status: 'pending' },
			include: { tribe: { select: { name: true } } }
		});
		if (!req) return gone();
		if (action === 'accept') {
			const already = await db.tribeMembership.findFirst({ where: { userId: req.userId } });
			if (already) {
				await db.tribeJoinRequest.update({ where: { id: req.id }, data: { status: 'rejected' } });
				return json({ error: 'That survivor already joined another tribe.' }, { status: 409 });
			}
			await db.tribeMembership.create({ data: { tribeId: req.tribeId, userId: req.userId, role: 'member' } });
			await db.tribeJoinRequest.update({ where: { id: req.id }, data: { status: 'accepted' } });
			await notify(req.userId, uid, 'tribe_accepted', { tribeName: req.tribe.name });
		} else {
			await db.tribeJoinRequest.update({ where: { id: req.id }, data: { status: 'rejected' } });
			await notify(req.userId, uid, 'tribe_rejected', { tribeName: req.tribe.name });
		}
	} else if (n.type === 'tribe_invite') {
		if (action === 'accept') {
			const tribeId = Number(p.tribeId ?? 0);
			const tribe = tribeId ? await db.tribe.findUnique({ where: { id: tribeId }, select: { id: true, name: true } }) : null;
			if (!tribe) return json({ error: 'That tribe no longer exists.' }, { status: 410 });
			// The invite only stands while the inviter is still an owner/admin there.
			const inviter = await db.tribeMembership.findFirst({ where: { tribeId, userId: n.actorUserId ?? -1, role: { in: ['owner', 'admin'] } } });
			if (!inviter) return gone();
			const already = await db.tribeMembership.findFirst({ where: { userId: uid } });
			if (already) return json({ error: 'You\'re already in a tribe. Leave it first to accept this invite.' }, { status: 409 });
			await db.tribeMembership.create({ data: { tribeId, userId: uid, role: 'member' } });
			await db.tribalActivity.create({ data: { tribeId, userId: uid, eventType: 'member_joined', metadata: { via: 'invite' } } });
			if (n.actorUserId) await notify(n.actorUserId, uid, 'tribe_invite_accepted', { tribeName: tribe.name, fromName: myName });
		}
	} else {
		return json({ error: 'This notification has nothing to accept.' }, { status: 400 });
	}

	const resolved = action === 'accept' ? 'accepted' : 'declined';
	await db.notification.update({
		where: { id },
		data: { read: true, payload: { ...p, resolved } as Prisma.InputJsonValue }
	});
	return json({ ok: true, resolved });
};
