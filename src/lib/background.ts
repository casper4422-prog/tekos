/** Once-a-minute jobs: boss reminders and server events. Started from hooks.server.ts. */
import { sendDueReminders, pruneReminders } from '$lib/reminders';
import { sendDueDiscordReminders } from '$lib/discordBot/remind';
import { pollAllServers, pruneServerEvents } from '$lib/rcon/worker';

const g = globalThis as unknown as { __tekosJobs?: ReturnType<typeof setInterval> };

export function startBackgroundJobs(): void {
	if (g.__tekosJobs) return;
	let minute = 0;
	const run = (name: string, job: () => Promise<unknown>) => job().catch(e => console.error(`[jobs] ${name} failed:`, (e as Error).message));
	const tick = () => {
		void run('reminders', () => sendDueReminders());
		void run('discord reminders', () => sendDueDiscordReminders());
		void run('server events', pollAllServers);
		if (minute++ % 720 === 0) { void run('prune reminders', () => pruneReminders()); void run('prune events', pruneServerEvents); }
	};
	g.__tekosJobs = setInterval(tick, 60_000);
	g.__tekosJobs.unref?.();
	setTimeout(tick, 5_000).unref?.();
}
