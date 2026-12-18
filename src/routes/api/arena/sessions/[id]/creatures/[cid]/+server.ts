import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db } from '$lib/db';
import { requireUser } from '$lib/auth';
import { intParam } from '$lib/params';
import { requireArenaMember, jsonTooBig } from '$lib/arenaAccess';

export const POST: RequestHandler = async ({ params, request, locals }) => {
	const sessionId = intParam(params.id);
	const uid = requireUser(locals).id;
	const denied = await requireArenaMember(sessionId, uid, true);
	if (denied) return denied;
	const { creatureId, creatureData } = await request.json().catch(() => ({}));
	if (jsonTooBig(creatureData, 20_000)) return json({ error: 'Creature data too large' }, { status: 413 });
	let ownedId: number | null = null;
	if (creatureId != null) {
		// Only your own vault creatures can be linked by id.
		const own = await db.creature.findFirst({ where: { id: Number(creatureId) || -1, userId: uid }, select: { id: true } });
		if (!own) return json({ error: 'Creature not found in your vault' }, { status: 404 });
		ownedId = own.id;
	}
	const row = await db.arenaCreature.create({ data: { sessionId, userId: uid, creatureId: ownedId, creatureData: creatureData ?? {} } });
	return json(row, { status: 201 });
};

export const DELETE: RequestHandler = async ({ params, locals }) => {
	const cid = intParam(params.cid, 'cid');
	const row = await db.arenaCreature.findFirst({ where: { id: cid, userId: requireUser(locals).id } });
	if (!row) return json({ error: 'Not found' }, { status: 404 });
	await db.arenaCreature.delete({ where: { id: cid } });
	return json({ ok: true });
};
