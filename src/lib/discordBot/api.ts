// Calls to Discord's REST API as the TekOS bot (always through discordFetch → Cloudflare relay).
import { env } from '$env/dynamic/private';
import { discordFetch } from '$lib/discordFetch';

const API = 'https://discord.com/api/v10';

// The TekOS app's public key (Developer Portal → General Information). It only checks that a
// request really came from Discord, so it is safe to keep here; the env var overrides it.
const PUBLIC_KEY = 'f590cfc79aa9c38700c516897bfeabd621d82c7041006fd2a974da35613ca8df';
export const discordPublicKey = (): string => env.DISCORD_PUBLIC_KEY?.trim() || PUBLIC_KEY;

export function botConfigured(): boolean {
	return !!(env.DISCORD_BOT_TOKEN && env.DISCORD_CLIENT_ID);
}

export async function botApi<T = unknown>(method: string, path: string, body?: unknown): Promise<{ ok: boolean; status: number; data: T | null }> {
	if (!env.DISCORD_BOT_TOKEN) return { ok: false, status: 0, data: null };
	const init: RequestInit = {
		method,
		headers: { Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`, 'Content-Type': 'application/json' },
		body: body === undefined ? undefined : JSON.stringify(body),
		signal: AbortSignal.timeout(8000)
	};
	try {
		let res = await discordFetch(API + path, init);
		if (res.status === 429) {
			const wait = Math.min(5, Number((await res.json().catch(() => ({}))).retry_after ?? 1));
			await new Promise(r => setTimeout(r, wait * 1000));
			res = await discordFetch(API + path, init);
		}
		const data = res.status === 204 ? null : ((await res.json().catch(() => null)) as T | null);
		if (!res.ok) console.warn(`[discord-bot] ${method} ${path.replace(/(\/webhooks\/\d+\/)[^/]+/, '$1…')} → ${res.status}`, JSON.stringify(data)?.slice(0, 300));
		return { ok: res.ok, status: res.status, data };
	} catch (e) {
		console.warn(`[discord-bot] ${method} ${path} failed:`, (e as Error).message);
		return { ok: false, status: 0, data: null };
	}
}

/** Public site address for links in Discord messages. */
export function siteUrl(): string {
	return (env.ORIGIN || env.PUBLIC_SITE_URL || 'https://tekos.onrender.com').replace(/\/$/, '');
}

/** Send a DM to a Discord user. Fails quietly (they may block DMs from server members). */
export async function sendDM(discordUserId: string, message: Record<string, unknown>): Promise<boolean> {
	const ch = await botApi<{ id: string }>('POST', '/users/@me/channels', { recipient_id: discordUserId });
	if (!ch.ok || !ch.data?.id) return false;
	const sent = await botApi('POST', `/channels/${ch.data.id}/messages`, { allowed_mentions: { parse: [] }, ...message });
	return sent.ok;
}
