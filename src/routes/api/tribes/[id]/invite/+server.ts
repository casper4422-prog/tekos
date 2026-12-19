import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db } from '$lib/db';
import { notify } from '$lib/notify';
import { requireUser } from '$lib/auth';
import { intParam } from '$lib/params';
import { canInviteToTribe } from '$lib/privacy';
import { rateLimit } from '$lib/rateLimit';

// Invite a survivor to this tribe. Owner/admin only. Sends a tribe_invite notification.
export const POST: RequestHandler = async ({ params, request, locals }) => {
	const uid = requireUser(locals).id;
	const id = intParam(params.id);

	const me = await db.tribeMembership.findFirst({ where: { tribeId: id, userId: uid }, include: { tribe: { select: { name: true } } } });
	if (!me || !['owner','admin'].includes(me.role)) return json({ error: 'Owner/admin only' }, { status: 403 });

	if (rateLimit(`tribe-invite:${uid}`, 30, 60 * 60 * 1000)) return json({ error: 'Too many invites — try again later.' }, { status: 429 });

	const body = await request.json().catch(() => ({}));
	const rawUserId = Number(body.userId);
	const handle = String(body.handle ?? '').trim();
	if (!Number.isFinite(rawUserId) && !handle) {
		return json({ error: 'userId or handle is required' }, { status: 400 });
	}
	if (handle.length > 254) return json({ error: 'Too long' }, { status: 400 });

	// Inviting by email must not reveal whether that email has an account (or is in a tribe),
	// so every outcome of an email invite gets the same answer. Callsigns are public — those
	// keep their specific errors.
	const byEmail = !Number.isFinite(rawUserId) && handle.includes('@');
	const neutral = () => json({ ok: true, message: 'If that email belongs to a survivor who can be invited, they\'ve been sent the invite.' });

	const target = Number.isFinite(rawUserId)
		? await db.user.findUnique({
			where: { id: rawUserId },
			select: { id: true, nickname: true, discordName: true }
		})
		: await db.user.findFirst({
			where: byEmail ? { email: { equals: handle, mode: 'insensitive' } } : { nickname: handle },
			select: { id: true, nickname: true, discordName: true }
		});
	if (!target) return byEmail ? neutral() : json({ error: 'Survivor not found' }, { status: 404 });

	const already = await db.tribeMembership.findFirst({ where: { userId: target.id } });
	if (already) return byEmail ? neutral() : json({ error: 'Already in a tribe' }, { status: 409 });

	if (!(await canInviteToTribe(uid, target.id))) {
		return byEmail ? neutral() : json({ error: 'This survivor isn\'t accepting tribe invites right now.' }, { status: 403 });
	}

	await notify(target.id, uid, 'tribe_invite', { tribeId: id, tribeName: me.tribe.name });
	await db.tribalActivity.create({ data: { tribeId: id, userId: uid, eventType: 'invite_sent', metadata: { targetId: target.id, targetName: target.nickname ?? target.discordName ?? 'Unknown survivor' } } });
	return byEmail ? neutral() : json({ ok: true });
};
