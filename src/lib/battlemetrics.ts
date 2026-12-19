/**
 * BattleMetrics — the live data source for ARK: Survival Ascended servers.
 *
 * ASA servers register on Epic Online Services and do NOT answer Steam A2S
 * queries, so BattleMetrics (which tracks EOS servers) is how TekOS gets
 * name / map / players / online status. Free public API, no key needed.
 *
 * Limits: 60 requests/minute per IP. Status for ALL users' servers is batched
 * into one call (up to 100 ids) and cached for 2 minutes, shared server-wide.
 */

const API = 'https://api.battlemetrics.com';
const CACHE_MS = 2 * 60 * 1000;

export type BMServer = {
	battlemetricsId: string;
	name: string;
	map: string | null;
	players: number;
	maxPlayers: number;
	online: boolean;
	ip: string | null;
	port: number | null;
	rank: number | null;
	country: string | null;
};

type RawServer = {
	id: string;
	attributes: {
		name: string;
		ip?: string;
		port?: number;
		players?: number;
		maxPlayers?: number;
		rank?: number;
		country?: string;
		status?: string;
		details?: { map?: string };
	};
};

function shape(s: RawServer): BMServer {
	const a = s.attributes;
	return {
		battlemetricsId: s.id,
		name: a.name,
		map: a.details?.map ?? null,
		players: a.players ?? 0,
		maxPlayers: a.maxPlayers ?? 0,
		online: a.status === 'online',
		ip: a.ip ?? null,
		port: a.port ?? null,
		rank: a.rank ?? null,
		country: a.country ?? null
	};
}

async function bm(params: URLSearchParams): Promise<RawServer[]> {
	const res = await fetch(`${API}/servers?${params}`, {
		headers: { Accept: 'application/json', 'User-Agent': 'TekOS (tekos.onrender.com)' },
		signal: AbortSignal.timeout(8000)
	});
	if (!res.ok) {
		const detail = (await res.text().catch(() => '')).slice(0, 200);
		console.error(`[battlemetrics] ${res.status} for ${params}: ${detail}`);
		throw new Error(`BattleMetrics returned ${res.status}${detail ? `: ${detail}` : ''}`);
	}
	const body = (await res.json()) as { data?: RawServer[] };
	return body.data ?? [];
}

/** Search ASA servers by name or IP. Busiest first. */
export async function searchServers(q: string): Promise<BMServer[]> {
	const params = new URLSearchParams({
		'filter[game]': 'arksa',
		'filter[search]': q,
		'page[size]': '15'
	});
	return (await bm(params)).map(shape).sort((a, b) => b.players - a.players);
}

const cache = new Map<string, { at: number; server: BMServer | null }>();

/**
 * Live status for a set of BattleMetrics ids. Cached ids are served from memory;
 * the rest go out in ONE batched request. Never throws — on failure, returns
 * whatever is cached (possibly stale) so pages still render.
 */
export async function serverStatuses(ids: string[]): Promise<Map<string, BMServer>> {
	const wanted = [...new Set(ids.filter(id => /^\d{1,12}$/.test(id)))].slice(0, 100);
	const now = Date.now();
	const stale = wanted.filter(id => {
		const c = cache.get(id);
		return !c || now - c.at > CACHE_MS;
	});

	if (stale.length) {
		try {
			const params = new URLSearchParams({
				'filter[ids][whitelist]': stale.join(','),
				'page[size]': '100'
			});
			const found = new Map((await bm(params)).map(s => [s.id, shape(s)]));
			for (const id of stale) cache.set(id, { at: now, server: found.get(id) ?? null });
		} catch {
			/* keep serving the last known values */
		}
	}

	const out = new Map<string, BMServer>();
	for (const id of wanted) {
		const s = cache.get(id)?.server;
		if (s) out.set(id, s);
	}
	return out;
}

/** Overlay live status onto saved server entries (those that have a battlemetricsId). */
export async function withLiveStatus<T extends Record<string, unknown>>(servers: T[]): Promise<Array<T & { live?: boolean }>> {
	const ids = servers.map(s => String(s.battlemetricsId ?? '')).filter(Boolean);
	if (!ids.length) return servers;
	const live = await serverStatuses(ids);
	return servers.map(s => {
		const l = live.get(String(s.battlemetricsId ?? ''));
		if (!l) return { ...s, online: false, live: false };
		return { ...s, online: l.online, players: l.players, maxPlayers: l.maxPlayers, map: l.map ?? s.map, live: true };
	});
}
