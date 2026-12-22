import { env } from '$env/dynamic/private';

/**
 * fetch() for anything on discord.com. When DISCORD_PROXY_URL + DISCORD_PROXY_SECRET are set
 * (Render env), the request goes through the TekOS Cloudflare relay (cloudflare/discord-relay.js)
 * so it leaves from Cloudflare's addresses instead of Render's shared ones, which Discord
 * sometimes blocks. Without them it's a plain fetch — nothing changes.
 */
const DISCORD_HOST = /^(?:ptb\.|canary\.)?discord(?:app)?\.com$/i;

export function discordFetch(url: string, init: RequestInit = {}): Promise<Response> {
	const proxy = env.DISCORD_PROXY_URL?.trim().replace(/\/+$/, '');
	const secret = env.DISCORD_PROXY_SECRET?.trim();
	let target: URL;
	try { target = new URL(url); } catch { return fetch(url, init); }

	if (!proxy || !secret || !DISCORD_HOST.test(target.hostname) || !target.pathname.startsWith('/api/')) {
		return fetch(url, init);
	}
	const headers = new Headers(init.headers);
	headers.set('X-TekOS-Key', secret);
	return fetch(`${proxy}${target.pathname}${target.search}`, { ...init, headers });
}
