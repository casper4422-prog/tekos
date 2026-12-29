// /remind: a DM at the time you asked for. Rows live in discord_reminders until sent.
import { db } from '$lib/db';
import { botConfigured, sendDM } from './api';
import { clean, COLORS } from './embeds';
import { parseDuration } from './duration';

const MAX_MS = 30 * 86_400_000;
const MAX_OPEN = 25;
const TRIES = 3;

export async function addReminder(discordId: string, what: string, when: string): Promise<{ ok: true; id: number; text: string; dueAt: Date } | { ok: false; error: string }> {
	const text = clean(what, 300);
	if (!text) return { ok: false, error: 'Say what to remind you about (links are removed).' };
	const ms = parseDuration(when);
	if (ms === null) return { ok: false, error: "I couldn't read that time. Try something like `45m`, `3h 20m` or `1d`." };
	if (ms < 60_000 || ms > MAX_MS) return { ok: false, error: 'Pick a time between 1 minute and 30 days.' };
	if ((await db.discordReminder.count({ where: { discordId } })) >= MAX_OPEN) return { ok: false, error: `You already have ${MAX_OPEN} reminders waiting.` };
	const dueAt = new Date(Date.now() + ms);
	const r = await db.discordReminder.create({ data: { discordId, text, dueAt, nextTryAt: dueAt }, select: { id: true } });
	wakeAt(dueAt.getTime());
	return { ok: true, id: r.id, text, dueAt };
}

// The background job only looks once a minute, so the next reminder due before its next look gets its own timer.
let timer: ReturnType<typeof setTimeout> | null = null;
let timerAt = Infinity;
function wakeAt(at: number): void {
	const now = Date.now();
	if (at - now > 65_000 || (timer && timerAt <= at)) return;
	if (timer) clearTimeout(timer);
	timerAt = at;
	timer = setTimeout(() => {
		timer = null; timerAt = Infinity;
		sendDueDiscordReminders().catch(e => console.error('[discord-bot] reminder failed:', (e as Error).message));
	}, Math.max(0, at - now) + 20);
	timer.unref?.();
}

/** Only your own. False when it was already sent or cancelled. */
export async function cancelReminder(discordId: string, id: number): Promise<boolean> {
	return (await db.discordReminder.deleteMany({ where: { id, discordId } })).count === 1;
}

/** Runs once a minute, and at the exact time of the next reminder. A failed DM is tried again twice, then dropped (the person blocks DMs). */
export async function sendDueDiscordReminders(now = Date.now()): Promise<number> {
	if (!botConfigured()) return 0;
	const due = await db.discordReminder.findMany({ where: { nextTryAt: { lte: new Date(now) } }, orderBy: { nextTryAt: 'asc' }, take: 50 });
	let sent = 0;
	for (const r of due) {
		// Claim it first, so an overlapping run can't send it twice.
		const mine = await db.discordReminder.updateMany({ where: { id: r.id, attempts: r.attempts }, data: { attempts: r.attempts + 1, nextTryAt: new Date(now + 5 * 60_000) } });
		if (mine.count !== 1) continue;
		const unix = Math.floor(r.dueAt.getTime() / 1000);
		const late = now - r.dueAt.getTime() > 5 * 60_000;
		const ok = await sendDM(r.discordId, { embeds: [{ title: '⏰ Reminder', description: clean(r.text, 300) + (late ? `\n\nThis was due <t:${unix}:R>.` : ''), color: COLORS.amber }] });
		if (ok) sent++;
		if (ok || r.attempts + 1 >= TRIES) await db.discordReminder.deleteMany({ where: { id: r.id } });
	}
	const next = await db.discordReminder.findFirst({ orderBy: { nextTryAt: 'asc' }, select: { nextTryAt: true } });
	if (next) wakeAt(next.nextTryAt.getTime());
	return sent;
}
