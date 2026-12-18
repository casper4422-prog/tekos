import { json } from '@sveltejs/kit';
import { db } from '$lib/db';

/** Returns an error Response unless `uid` is a member of an existing arena room (optionally: an open one). */
export async function requireArenaMember(sessionId: number, uid: number, mustBeOpen = false): Promise<Response | null> {
	const session = await db.arenaSession.findUnique({ where: { id: sessionId }, select: { status: true } });
	if (!session) return json({ error: 'Not found' }, { status: 404 });
	const member = await db.arenaSessionMember.findFirst({ where: { sessionId, userId: uid }, select: { id: true } });
	if (!member) return json({ error: 'Join this war room first.' }, { status: 403 });
	if (mustBeOpen && session.status !== 'open') return json({ error: 'This room is closed.' }, { status: 409 });
	return null;
}

/** Rejects JSON payloads larger than `maxBytes` once serialized. */
export function jsonTooBig(value: unknown, maxBytes: number): boolean {
	try { return JSON.stringify(value ?? null).length > maxBytes; } catch { return true; }
}
