import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db } from '$lib/db';
import { requireUser } from '$lib/auth';
import { parseStart } from '$lib/arena';
import { intParam } from '$lib/params';

export const GET: RequestHandler = async ({ params, locals }) => {
	requireUser(locals);
	const id = intParam(params.id);
	const session = await db.arenaSession.findUnique({
		where: { id },
		include: {
			creator: { select: { id:true, nickname:true } },
			members: { include: { user: { select: { id:true, nickname:true } } } },
			creatures: { include: { user: { select: { nickname:true } } } },
			chats: { include: { user: { select: { nickname:true } } }, orderBy: { createdAt: 'asc' }, take: 100 }
		}
	});
	if (!session) return json({ error: 'Not found' }, { status: 404 });
	return json(session);
};

// Creator sets, changes or clears the room's planned start time.
export const PATCH: RequestHandler = async ({ params, request, locals }) => {
	const uid = requireUser(locals).id;
	const id = intParam(params.id);
	const session = await db.arenaSession.findUnique({ where: { id }, select: { creatorUserId: true, status: true } });
	if (!session) return json({ error: 'Not found' }, { status: 404 });
	if (session.creatorUserId !== uid) return json({ error: 'Only the room creator can change the start time.' }, { status: 403 });
	if (session.status !== 'open') return json({ error: 'This room is closed.' }, { status: 409 });
	const body = await request.json().catch(() => ({}));
	const scheduledAt = parseStart(body.scheduledAt);
	if (scheduledAt === 'invalid') return json({ error: 'Start time must be in the future and within 30 days.' }, { status: 400 });
	await db.arenaSession.update({ where: { id }, data: { scheduledAt } });
	return json({ ok: true, scheduledAt });
};
