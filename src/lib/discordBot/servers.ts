// /server and /population: the servers a survivor saved in Settings → Cluster, with the site's live status.
import { db } from '$lib/db';
import { withLiveStatus } from '$lib/arkServers';
import { clean, COLORS } from './embeds';

type Saved = Record<string, unknown>;
const obj = (v: unknown) => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Saved) : {});
const list = (v: unknown) => (Array.isArray(v) ? (v as Saved[]).filter(s => String(s?.name ?? '').trim()) : null);

/** Same places the Feed looks: Settings first, then where old accounts kept them. */
export async function savedServers(userId: number): Promise<Saved[]> {
	const u = await db.user.findUnique({ where: { id: userId }, select: { settings: true, pinnedCreatures: true } });
	return list(obj(obj(u?.settings).cluster).servers) ?? list(obj(u?.pinnedCreatures).servers) ?? [];
}

type Live = Saved & { live: boolean };
const name = (s: Saved, max = 80) => clean(s.name, max) || 'Unnamed server';
const players = (s: Live) => `${Number(s.players) || 0}/${Number(s.maxPlayers) || '?'}`;

export function pickServer(servers: Saved[], q: string): Saved | null {
	const n = q.trim().toLowerCase();
	if (!n) return servers.length === 1 ? servers[0] : null;
	const by = (f: (x: string) => boolean) => servers.find(s => f(String(s.name).trim().toLowerCase()));
	// suggestions are cut to Discord's 100 characters
	return by(x => x === n) ?? by(x => x.startsWith(n)) ?? by(x => x.includes(n)) ?? null;
}

export async function serverEmbed(server: Saved) {
	const [s] = await withLiveStatus([server]);
	if (!s.live) return { title: name(s), description: "No live status. This server isn't on the official or Nitrado lists right now.", color: COLORS.grey };
	const up = s.online === true;
	return {
		title: name(s),
		color: up ? COLORS.green : COLORS.red,
		fields: [
			{ name: 'Status', value: up ? '🟢 Online' : '🔴 Offline', inline: true },
			...(up ? [{ name: 'Players', value: players(s), inline: true }] : []),
			...(s.map ? [{ name: 'Map', value: clean(s.map, 60), inline: true }] : [])
		]
	};
}

export async function populationEmbed(servers: Saved[]) {
	const all = await withLiveStatus(servers);
	const up = all.filter(s => s.live && s.online === true).sort((a, b) => Number(b.players) - Number(a.players));
	const rest = all.filter(s => !up.includes(s));
	const lines = [
		...up.map(s => `**${players(s)}** · ${name(s, 70)}`),
		...rest.map(s => `${s.live ? '🔴 offline' : 'no live status'} · ${name(s, 70)}`)
	];
	const shown: string[] = [];
	let size = 0;
	for (const l of lines) { if ((size += l.length + 1) > 3900) break; shown.push(l); }
	if (shown.length < lines.length) shown.push(`…and ${lines.length - shown.length} more`);
	const total = up.reduce((a, s) => a + (Number(s.players) || 0), 0);
	return {
		title: up.length ? `${total.toLocaleString('en-US')} player${total === 1 ? '' : 's'} on your servers right now` : 'Your servers',
		description: shown.join('\n'),
		color: up.length ? COLORS.green : COLORS.grey
	};
}
