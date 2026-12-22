/**
 * TekOS → Discord relay (Cloudflare Worker, free plan).
 *
 * Why: Render's free plan sends from shared IP addresses that Discord sometimes
 * blocks because of other sites' traffic. This Worker forwards TekOS's Discord
 * calls from Cloudflare's addresses instead.
 *
 * Safety:
 *  - Only requests carrying the secret header X-TekOS-Key (= the TEKOS_KEY secret) are forwarded.
 *  - Only paths under /api/ are forwarded, and only to discord.com. It is not an open proxy.
 *
 * Deploy: Cloudflare dashboard → Workers & Pages → Create → Worker → paste this file → Deploy,
 * then Settings → Variables and Secrets → add Secret TEKOS_KEY.
 * TekOS side (Render env): DISCORD_PROXY_URL = https://<worker>.workers.dev, DISCORD_PROXY_SECRET = same key.
 */
export default {
	async fetch(request, env) {
		const url = new URL(request.url);

		if (!env.TEKOS_KEY || request.headers.get('X-TekOS-Key') !== env.TEKOS_KEY) {
			return new Response('Forbidden', { status: 403 });
		}
		if (!url.pathname.startsWith('/api/')) {
			return new Response('Not found', { status: 404 });
		}

		const target = 'https://discord.com' + url.pathname + url.search;
		const headers = new Headers();
		for (const h of ['Authorization', 'Content-Type', 'X-Audit-Log-Reason', 'Accept']) {
			const v = request.headers.get(h);
			if (v) headers.set(h, v);
		}
		headers.set('User-Agent', 'DiscordBot (https://tekos.onrender.com, 1.0) TekOS-relay');

		const init = { method: request.method, headers };
		if (!['GET', 'HEAD'].includes(request.method)) init.body = await request.arrayBuffer();

		const res = await fetch(target, init);
		const out = new Headers();
		for (const h of ['Content-Type', 'Retry-After', 'X-RateLimit-Scope', 'X-RateLimit-Remaining', 'X-RateLimit-Reset-After', 'X-RateLimit-Bucket']) {
			const v = res.headers.get(h);
			if (v) out.set(h, v);
		}
		// 204/304 must not carry a body.
		const body = res.status === 204 || res.status === 304 ? null : res.body;
		return new Response(body, { status: res.status, headers: out });
	}
};
