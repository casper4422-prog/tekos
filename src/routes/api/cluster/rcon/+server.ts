import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import type { Prisma } from '@prisma/client';
import { db } from '$lib/db';
import { requireUser } from '$lib/auth';
import { rateLimit } from '$lib/rateLimit';
import { pollServer, readConfig, rconStatus } from '$lib/rcon/worker';

/** Connection state of my own RCON server, as last seen by the background reader. */
export const GET: RequestHandler = async ({ locals }) => {
	const uid = requireUser(locals).id;
	// ready = the tables behind server events and boss reminders exist on this deployment
	const ready = await Promise.all([db.serverEvent.findFirst({ select: { id: true } }), db.sentReminder.findFirst({ select: { key: true } })]).then(() => true, () => false);
	return json({ status: rconStatus(uid), ready });
};

/** Connect with the saved details right now and say what happened. */
export const POST: RequestHandler = async ({ locals }) => {
	const uid = requireUser(locals).id;
	if (rateLimit(`rcon-test:${uid}`, 5, 60_000)) return json({ error: 'Give it a minute before trying again.' }, { status: 429 });
	const user = await db.user.findUnique({ where: { id: uid }, select: { settings: true } });
	const config = readConfig(user?.settings);
	if (!config) return json({ error: 'Save the address, port and password first.' }, { status: 400 });
	return json({ status: await pollServer(uid, config) });
};

/** Forget the connection, the password and everything read through it. */
export const DELETE: RequestHandler = async ({ locals }) => {
	const uid = requireUser(locals).id;
	const user = await db.user.findUnique({ where: { id: uid }, select: { settings: true } });
	const settings = { ...((user?.settings as Record<string, unknown> | null) ?? {}) };
	const { rcon: _gone, ...cluster } = (settings.cluster as Record<string, unknown> | undefined) ?? {};
	await db.user.update({ where: { id: uid }, data: { settings: { ...settings, cluster } as Prisma.InputJsonValue } });
	await db.serverEvent.deleteMany({ where: { ownerUserId: uid } });
	return json({ ok: true });
};
