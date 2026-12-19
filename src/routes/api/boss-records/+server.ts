import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db } from '$lib/db';
import { postToUserDiscord, plain } from '$lib/discordWebhook';
import { requireUser } from '$lib/auth';

export const GET: RequestHandler = async ({ locals }) => {
	const records = await db.bossRecord.findMany({ where: { userId: requireUser(locals).id }, orderBy: { createdAt: 'desc' }, take: 50 });
	return json(records);
};

export const POST: RequestHandler = async ({ request, locals, url }) => {
	const uid = requireUser(locals).id;
	const { bossName, mapName, difficulty, outcome, notes, creaturesUsed, squadMembers, duration } = await request.json();
	// Pack squad + duration into creaturesUsed so no schema migration is needed.
	// Old records store a plain array; new records store { creatures, squad, duration }.
	const str = (v: unknown, max: number) => v == null || (typeof v === 'string' && v.length <= max);
	if (typeof bossName !== 'string' || !bossName.trim() || bossName.length > 100) return json({ error: 'Boss name required (max 100)' }, { status: 400 });
	if (!str(mapName, 100) || !str(difficulty, 30) || !str(outcome, 30) || !str(notes, 2000) || (duration != null && (typeof duration !== 'number' || !Number.isFinite(duration) || duration < 0 || duration > 100000))) return json({ error: 'Invalid field' }, { status: 400 });
	if ((creaturesUsed != null && !Array.isArray(creaturesUsed)) || (squadMembers != null && !Array.isArray(squadMembers)) || (creaturesUsed?.length ?? 0) > 50 || (squadMembers?.length ?? 0) > 50) return json({ error: 'Too many creatures or squad members' }, { status: 400 });
	const receiptData = { creatures: creaturesUsed ?? [], squad: squadMembers ?? [], duration: duration ?? null };
	const record = await db.bossRecord.create({ data: { userId:uid, bossName, mapName:mapName??null, difficulty:difficulty??null, outcome:outcome??'success', notes:notes??null, creaturesUsed:receiptData } });
	// Log to activity feed
	await db.activityEvent.create({ data: { userId:uid, type:'boss_fight', data:{ bossName, difficulty, outcome:outcome??'success' } } }).catch(() => {});
	{
		const won = (outcome ?? 'success') === 'success';
		postToUserDiscord(uid, 'warRoom',
			`${won ? '🏆 Defeated' : '💀 Fell to'} **${plain(bossName)}**${difficulty ? ` · ${plain(String(difficulty).toUpperCase(), 10)}` : ''}${mapName ? ` · ${plain(mapName, 40)}` : ''}\n${url.origin}/badges`
		).catch(() => {});
	}
	return json(record, { status: 201 });
};
