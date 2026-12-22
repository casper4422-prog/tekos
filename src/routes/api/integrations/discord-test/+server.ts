import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireUser } from '$lib/auth';
import { rateLimit } from '$lib/rateLimit';
import { db } from '$lib/db';
import { isValidDiscordWebhookUrl } from '$lib/discordTribeWebhook';
import { discordFetch } from '$lib/discordFetch';
import { env } from '$env/dynamic/private';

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
		const res = await discordFetch(hook, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ username: 'TekOS', content: `✅ TekOS is connected to this channel.\n${url.origin}/settings?tab=integrations`, allowed_mentions: { parse: [] } }),
			signal: AbortSignal.timeout(8000)
		});
		if (res.ok) return json({ ok: true });
		if (res.status === 403 && (await res.clone().text().catch(() => '')) === 'Forbidden') {
			return json({ error: 'The TekOS relay refused the key — DISCORD_PROXY_SECRET in Render must match TEKOS_KEY in Cloudflare exactly.' }, { status: 502 });
		}
		if (res.status === 429) {
			const text = await res.text().catch(() => '');
			let detail: { retry_after?: number; global?: boolean; message?: string } = {};
			try { detail = JSON.parse(text); } catch { /* not JSON */ }
			const blockedIp = !detail.retry_after && /1015|cloudflare|banned|blocked/i.test(text);
			console.error('[discord-test] 429', res.headers.get('x-ratelimit-scope'), text.slice(0, 300));
			if (blockedIp) return json({ error: 'Discord is temporarily blocking TekOS\'s server address (shared hosting). Not your webhook — try again later.', kind: 'ip-block' }, { status: 502 });
			const wait = Math.ceil(Number(detail.retry_after ?? 0));
			const scope = res.headers.get('x-ratelimit-scope') ?? (detail.global ? 'global' : 'webhook');
			return json({ error: `Discord says slow down (${scope} limit). Wait ${wait || 'a few'} seconds and try again.`, kind: scope }, { status: 429 });
		}
		if (res.status === 404 || res.status === 401) return json({ error: 'Discord says this webhook no longer exists. Make a new one and paste it again.' }, { status: 400 });
		return json({ error: `Discord refused the post (${res.status}).` }, { status: 502 });
	} catch (e) {
		const err = e as { name?: string; message?: string; cause?: { code?: string; hostname?: string } };
		const code = err.cause?.code ?? err.name ?? 'error';
		const viaRelay = !!(env.DISCORD_PROXY_URL && env.DISCORD_PROXY_SECRET);
		console.error('[discord-test] fetch failed', code, err.cause?.hostname ?? '', err.message);
		const where = viaRelay ? 'the TekOS relay (check DISCORD_PROXY_URL in Render)' : 'Discord';
		const why = code === 'ENOTFOUND' ? 'address not found' : code === 'TimeoutError' ? 'timed out' : code;
		return json({ error: `Could not reach ${where}: ${why}.` }, { status: 502 });
	}
};
