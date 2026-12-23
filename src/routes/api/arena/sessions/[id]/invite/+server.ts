import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db } from '$lib/db';
import { notify } from '$lib/notify';
import { requireUser } from '$lib/auth';
import { intParam } from '$lib/params';
import { requireArenaMember } from '$lib/arenaAccess';
import { rateLimit } from '$lib/rateLimit';

export const POST: RequestHandler = async ({ params, request, locals }) => {
	const uid = requireUser(locals).id;
	const sessionId = intParam(params.id);
	const denied = await requireArenaMember(sessionId, uid, true);
	if (denied) return denied;
	if (rateLimit(`arena-invite:${uid}`, 40, 60 * 60 * 1000)) return json({ error: 'Too many invites, try again later' }, { status: 429 });
	const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
	const friendUserId = Number(body.friendUserId);
	if (!Number.isInteger(friendUserId) || friendUserId <= 0 || friendUserId === uid) return json({ error: 'Invalid survivor' }, { status: 400 });
	// Invites go to friends only, so the join code isn't handed to strangers.
	const friends = await db.friendship.findFirst({
		where: { status: 'accepted', OR: [{ userId: uid, friendUserId }, { userId: friendUserId, friendUserId: uid }] },
		select: { id: true }
	});
	if (!friends) return json({ error: 'You can only invite friends.' }, { status: 403 });
	const session = await db.arenaSession.findUnique({ where: { id: sessionId }, select: { bossName:true, joinCode:true, difficulty:true } });
	if (!session) return json({ error: 'Session not found' }, { status: 404 });
	const me = await db.user.findUnique({ where: { id: uid }, select: { nickname:true, discordName:true } });
	await notify(friendUserId, uid, 'war_room_invite', {
		fromName: me?.nickname ?? me?.discordName ?? 'Unknown survivor',
		bossName: session.bossName,
		difficulty: session.difficulty,
		joinCode: session.joinCode,
		sessionId
	});
	return json({ ok: true });
};
