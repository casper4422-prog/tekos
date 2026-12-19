import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db } from '$lib/db';
import { postToUserDiscord, plain } from '$lib/discordWebhook';
import { randomBytes } from 'crypto';
import { requireUser } from '$lib/auth';
import { parseStart } from '$lib/arena';
import { postToTribeChannel, COLOR_SUCCESS } from '$lib/discordTribeWebhook';

export const GET: RequestHandler = async ({ locals }) => {
	requireUser(locals);
	const sessions = await db.arenaSession.findMany({
		where: { status: 'open' }, orderBy: { createdAt: 'desc' },
		include: { creator: { select: { nickname:true } }, _count: { select: { members:true, creatures:true } } }
	});
	return json(sessions.map(s => ({ ...s, memberCount: s._count.members, creatureCount: s._count.creatures })));
};

export const POST: RequestHandler = async ({ request, locals, url }) => {
	const uid = requireUser(locals).id;
	const { bossId, bossName, difficulty, scheduledAt: rawStart } = await request.json();
	const scheduledAt = parseStart(rawStart);
	if (scheduledAt === 'invalid') return json({ error: 'Start time must be in the future and within 30 days.' }, { status: 400 });
	const joinCode = randomBytes(4).toString('hex').toUpperCase();
	const session = await db.arenaSession.create({ data: { bossId, bossName, creatorUserId: uid, joinCode, difficulty: difficulty ?? 'alpha', scheduledAt } });
	await db.arenaSessionMember.create({ data: { sessionId: session.id, userId: uid } });

	// Discord — post to the creator's tribe webhook (if they're in a tribe with a webhook set).
	const membership = await db.tribeMembership.findFirst({ where: { userId: uid }, select: { tribeId: true } });
	if (membership) {
		postToTribeChannel(membership.tribeId, {
			title: '⚔ War Room Opened',
			description: `**${bossName}** · ${String(difficulty ?? 'alpha').toUpperCase()}`,
			color: COLOR_SUCCESS,
			fields: [
				{ name: 'Join Code', value: `\`${joinCode}\``, inline: true },
				// <t:unix:F> renders in each Discord viewer's own time zone.
				...(scheduledAt ? [{ name: 'Starts', value: `<t:${Math.floor(scheduledAt.getTime() / 1000)}:F> (<t:${Math.floor(scheduledAt.getTime() / 1000)}:R>)`, inline: true }] : []),
				{ name: 'Status',    value: 'Recruiting tribe to commit creatures & roll out.', inline: false }
			],
			timestamp: new Date().toISOString()
		}).catch(() => {});
	}

	postToUserDiscord(uid, 'warRoom',
		`⚔️ War room opened: **${plain(bossName)}** · ${plain(String(difficulty ?? 'alpha').toUpperCase(), 10)}` +
		(scheduledAt ? ` · starts <t:${Math.floor(scheduledAt.getTime() / 1000)}:R>` : '') +
		` · join code \`${joinCode}\`\n${url.origin}/overseer`
	).catch(() => {});

	return json(session, { status: 201 });
};
