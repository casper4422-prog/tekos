import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireUser } from '$lib/auth';
import { rateLimit } from '$lib/rateLimit';
import { searchServers } from '$lib/battlemetrics';

/** GET /api/cluster/search?q=TheIsland5326 → up to 15 ASA servers matching a name or IP, busiest first. */
export const GET: RequestHandler = async ({ url, locals }) => {
	const uid = requireUser(locals).id;
	const q = (url.searchParams.get('q') ?? '').trim();
	if (q.length < 3 || q.length > 100) return json({ error: 'Type at least 3 characters.' }, { status: 400 });
	// BattleMetrics allows 60 req/min for the whole site — keep one user from eating it.
	if (rateLimit(`bm-search:${uid}`, 15, 60 * 1000)) return json({ error: 'Slow down a little — try again in a minute.' }, { status: 429 });
	try {
		return json({ results: await searchServers(q) });
	} catch (e) {
		const msg = e instanceof Error ? e.message : String(e);
		console.error('[cluster/search]', msg);
		return json({ error: `BattleMetrics lookup failed (${msg.slice(0, 160)})` }, { status: 502 });
	}
};
