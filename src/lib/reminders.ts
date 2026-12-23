/**
 * Boss-fight reminders: 24 hours, 1 hour and 15 minutes before a scheduled fight.
 *
 * Covers Overseer rooms with a start time (everyone in the room) and tribe war rooms
 * (everyone in the tribe), plus the tribe's Discord channel. Runs once a minute from
 * hooks.server.ts. If the server was asleep it sends only the closest reminder when it
 * wakes, with the real time left. `sent_reminders` makes each one go out exactly once.
 */
import { db } from '$lib/db';
import { notify } from '$lib/notify';
import { postToTribeChannel, COLOR_WARN, COLOR_DANGER } from '$lib/discordTribeWebhook';
import { postToUserDiscord, plain } from '$lib/discordWebhook';

const MIN = 60_000;
export const STEPS = [
	{ id: '15m', ms: 15 * MIN, label: '15 minutes' },
	{ id: '1h', ms: 60 * MIN, label: '1 hour' },
	{ id: '24h', ms: 24 * 60 * MIN, label: '24 hours' }
] as const;

/** The reminder due now, or null. Skips steps that had already passed when the fight was made. */
export function dueStep(now: number, start: number, createdAt: number): (typeof STEPS)[number] | null {
	const left = start - now;
	if (left <= 0) return null;
	const step = STEPS.find(s => left <= s.ms);
	return step && createdAt < start - step.ms ? step : null;
}

/** "24 hours" when on time, otherwise the real time left. */
export function timeLeft(leftMs: number, step: (typeof STEPS)[number]): string {
	if (step.ms - leftMs < 3 * MIN) return step.label;
	const m = Math.max(1, Math.round(leftMs / MIN));
	if (m < 60) return `${m} minute${m === 1 ? '' : 's'}`;
	const h = Math.round(m / 60);
	return `${h} hour${h === 1 ? '' : 's'}`;
}

/** True for the one caller that gets to send this reminder. */
async function claim(key: string): Promise<boolean> {
	const r = await db.sentReminder.createMany({ data: [{ key }], skipDuplicates: true });
	return r.count === 1;
}

const cap = (s: string | null) => (s ? s.charAt(0).toUpperCase() + s.slice(1) + ' ' : '');

export async function sendDueReminders(now = Date.now()): Promise<number> {
	const window = { gt: new Date(now), lte: new Date(now + STEPS[2].ms) };
	const [rooms, fights] = await Promise.all([
		db.arenaSession.findMany({
			where: { status: 'open', scheduledAt: window },
			select: { id: true, bossName: true, difficulty: true, scheduledAt: true, createdAt: true, creatorUserId: true, members: { select: { userId: true } } }
		}),
		db.warRoom.findMany({
			where: { status: { in: ['scheduled', 'in_progress'] }, scheduledAt: window },
			select: { id: true, tribeId: true, bossName: true, difficulty: true, scheduledAt: true, createdAt: true, tribe: { select: { name: true, members: { select: { userId: true } } } } }
		})
	]);
	const jobs = [
		...rooms.map(r => ({ kind: 'room' as const, id: r.id, boss: r.bossName, difficulty: r.difficulty, start: r.scheduledAt!, createdAt: r.createdAt, users: r.members.map(m => m.userId), creator: r.creatorUserId, tribeId: null as number | null, tribeName: undefined as string | undefined })),
		...fights.map(f => ({ kind: 'tribe' as const, id: f.id, boss: f.bossName, difficulty: f.difficulty, start: f.scheduledAt, createdAt: f.createdAt, users: f.tribe.members.map(m => m.userId), creator: null as number | null, tribeId: f.tribeId as number | null, tribeName: f.tribe.name as string | undefined }))
	];

	let sent = 0;
	for (const j of jobs) {
		const start = j.start.getTime();
		const step = dueStep(now, start, j.createdAt.getTime());
		if (!step) continue;
		// The start time is part of the key: moving a fight brings its reminders back.
		if (!(await claim(`${j.kind}:${j.id}:${start}:${step.id}`))) continue;
		sent++;
		const left = timeLeft(start - now, step);
		const name = `${cap(j.difficulty)}${j.boss}`;
		for (const userId of new Set(j.users)) {
			await notify(userId, null, 'boss_reminder', {
				bossName: j.boss, difficulty: j.difficulty, startsIn: left, startsAt: j.start.toISOString(),
				...(j.kind === 'room' ? { sessionId: j.id } : { warRoomId: j.id, tribeName: j.tribeName })
			});
		}
		const unix = Math.floor(start / 1000);
		const tribeId = j.tribeId ?? (await db.tribeMembership.findFirst({ where: { userId: j.creator! }, select: { tribeId: true } }))?.tribeId;
		if (tribeId) {
			void postToTribeChannel(tribeId, {
				title: `⏰ Boss fight in ${left}`,
				description: `**${plain(name, 80)}** starts <t:${unix}:F> (<t:${unix}:R>)`,
				color: step.id === '24h' ? COLOR_WARN : COLOR_DANGER
			});
		}
		if (j.creator) void postToUserDiscord(j.creator, 'warRoom', `⏰ **${plain(name, 80)}** starts <t:${unix}:R>`);
	}
	return sent;
}

export async function pruneReminders(now = Date.now()): Promise<void> {
	await db.sentReminder.deleteMany({ where: { createdAt: { lt: new Date(now - 45 * 86_400_000) } } });
}
