/**
 * Live ASA server status from Wildcard's own public server lists — the same
 * lists the in-game browser reads. Free, no key, no per-call cost.
 *
 *   official:   https://cdn2.arkdedicated.com/servers/asa/officialserverlist.json
 *   unofficial: https://cdn2.arkdedicated.com/servers/asa/unofficialserverlist.json  (Nitrado-hosted only)
 *
 * Self-hosted / other-host unofficial servers aren't in either list; they show
 * "no live status". (BattleMetrics went subscription-only in 2026 — see build-decisions.md.)
 *
 * Both lists are downloaded at most once per 2 minutes, server-wide, and indexed by name.
 */

const LISTS = {
	official: 'https://cdn2.arkdedicated.com/servers/asa/officialserverlist.json',
	unofficial: 'https://cdn2.arkdedicated.com/servers/asa/unofficialserverlist.json'
} as const;
const CACHE_MS = 2 * 60 * 1000;
// A server whose entry hasn't been refreshed in this long is treated as offline.
const STALE_SEC = 10 * 60;

export type ArkServer = {
	serverKey: string; // lower-cased name — what saved servers are matched on
	name: string;
	map: string | null;
	players: number;
	maxPlayers: number;
	online: boolean;
	ip: string | null;
	port: number | null;
	official: boolean;
	pve: boolean | null;
};

type Raw = Record<string, unknown>;

/** "TheIsland_WP" → "The Island", "ScorchedEarth_WP" → "Scorched Earth". */
function prettyMap(m: unknown): string | null {
	if (typeof m !== 'string' || !m) return null;
	return m.replace(/_WP$/i, '').replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').trim();
}

function shape(r: Raw, official: boolean, nowSec: number): ArkServer | null {
	const name = String(r.Name ?? r.SessionName ?? '').trim();
	if (!name) return null;
	const updated = Number(r.LastUpdated ?? 0);
	const fresh = updated > 0 ? nowSec - updated < STALE_SEC : true;
	return {
		serverKey: name.toLowerCase(),
		name,
		map: prettyMap(r.MapName),
		players: Number(r.NumPlayers ?? 0) || 0,
		maxPlayers: Number(r.MaxPlayers ?? 0) || 0,
		online: fresh,
		ip: typeof r.IP === 'string' ? r.IP : null,
		port: Number(r.Port) || null,
		official,
		pve: typeof r.SessionIsPve === 'number' || typeof r.SessionIsPve === 'boolean' ? !!r.SessionIsPve : null
	};
}

async function download(url: string, official: boolean): Promise<ArkServer[]> {
	const res = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
	if (!res.ok) throw new Error(`${official ? 'official' : 'unofficial'} list returned ${res.status}`);
	const body = (await res.json()) as unknown;
	const rows = Array.isArray(body) ? (body as Raw[]) : [];
	const nowSec = Date.now() / 1000;
	return rows.map(r => shape(r, official, nowSec)).filter((s): s is ArkServer => !!s);
}

let index: { at: number; byKey: Map<string, ArkServer>; all: ArkServer[] } | null = null;
let inflight: Promise<void> | null = null;

async function refresh(): Promise<void> {
	const [off, unoff] = await Promise.allSettled([download(LISTS.official, true), download(LISTS.unofficial, false)]);
	if (off.status === 'rejected' && unoff.status === 'rejected') {
		console.error('[arkServers] both lists failed:', off.reason, unoff.reason);
		throw off.reason instanceof Error ? off.reason : new Error('Server lists unavailable');
	}
	const all = [
		...(off.status === 'fulfilled' ? off.value : index?.all.filter(s => s.official) ?? []),
		...(unoff.status === 'fulfilled' ? unoff.value : index?.all.filter(s => !s.official) ?? [])
	];
	const byKey = new Map<string, ArkServer>();
	for (const s of all) {
		const prev = byKey.get(s.serverKey);
		if (!prev || (s.online && !prev.online)) byKey.set(s.serverKey, s);
	}
	index = { at: Date.now(), byKey, all: [...byKey.values()] };
}

/** Fresh index (≤2 min old). Concurrent callers share one download. Falls back to the last good index. */
async function getIndex(): Promise<NonNullable<typeof index>> {
	if (!index || Date.now() - index.at > CACHE_MS) {
		inflight ??= refresh().finally(() => { inflight = null; });
		try { await inflight; } catch (e) { if (!index) throw e; }
	}
	return index!;
}

/** Find servers by part of the name or IP. Busiest first, max 15. */
export async function searchServers(q: string): Promise<ArkServer[]> {
	const needle = q.trim().toLowerCase();
	const { all } = await getIndex();
	return all
		.filter(s => s.serverKey.includes(needle) || (s.ip ?? '').startsWith(needle))
		.sort((a, b) => b.players - a.players)
		.slice(0, 15);
}

/**
 * Overlay live status onto saved servers by name. Works for servers saved before
 * this change too. Never throws — pages render with `live: false` if lists are down.
 */
export async function withLiveStatus<T extends Record<string, unknown>>(servers: T[]): Promise<Array<T & { live: boolean }>> {
	if (!servers.length) return [];
	let byKey: Map<string, ArkServer> | null = null;
	try { byKey = (await getIndex()).byKey; } catch { /* lists down */ }
	return servers.map(s => {
		const hit = byKey?.get(String(s.name ?? '').trim().toLowerCase());
		if (!hit) return { ...s, live: false };
		return { ...s, online: hit.online, players: hit.players, maxPlayers: hit.maxPlayers, map: hit.map ?? s.map, live: true };
	});
}

/** One listed server by its exact name (any case), or null. */
export async function serverByName(name: string): Promise<ArkServer | null> {
	return (await getIndex()).byKey.get(name.trim().toLowerCase()) ?? null;
}
