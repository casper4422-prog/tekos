import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireUser } from '$lib/auth';
import { rateLimit } from '$lib/rateLimit';
import { db } from '$lib/db';
import { isValidDiscordWebhookUrl } from '$lib/discordTribeWebhook';

/**
 * POST /api/integrations/discord-test — send one test message to the SAVED personal webhook.
 * Uses the saved URL only (never a URL from the request), so it can't be used to hit other addresses.
 */
export const POST: RequestHandler = async ({ locals, url }) => {
	const uid = requireUser(locals).id;
	if (rateLimit(`discord-test:${uid}`, 5, 60 * 60 * 1000)) return json({ error: 'Test limit reached — try again in an hour.' }, { status: 429 });

	const user = await db.user.findUnique({ where: { id: uid }, select: { settings: true } });
	const integrations = ((user?.settings as Record<string, unknown> | null)?.integrations ?? {}) as Record<string, unknown>;
	const hook = typeof integrations.discordWebhook === 'string' ? integrations.discordWebhook.trim() : '';
	if (!hook) return json({ error: 'Save a webhook first, then test it.' }, { status: 400 });
	if (!isValidDiscordWebhookUrl(hook)) return json({ error: 'The saved webhook isn\'t a Discord webhook link.' }, { status: 400 });

	try {
		const res = await fetch(hook, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ username: 'TekOS', content: `✅ TekOS is connected to this channel.\n${url.origin}/settings?tab=integrations`, allowed_mentions: { parse: [] } }),
			signal: AbortSignal.timeout(8000)
		});
		if (res.ok) return json({ ok: true });
		if (res.status === 404 || res.status === 401) return json({ error: 'Discord says this webhook no longer exists. Make a new one and paste it again.' }, { status: 400 });
		return json({ error: `Discord refused the post (${res.status}).` }, { status: 502 });
	} catch {
		return json({ error: 'Could not reach Discord — try again shortly.' }, { status: 502 });
	}
};
