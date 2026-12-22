/**
 * Discord role-sync. TekOS gives linked survivors a role in the community Discord
 * for their current Breeder Rank and their highest Boss Ready tier.
 *
 * REST only — no gateway connection, no always-on bot process, no per-call cost.
 * Env: DISCORD_BOT_TOKEN, DISCORD_GUILD_ID. Missing either → feature is off.
 * Bot needs "Manage Roles", and its own role must sit ABOVE the roles below.
 *
 * Roles are matched by exact name. Only names in MANAGED_ROLES are ever touched,
 * so every other role in the server is safe. Missing roles are created on first sync.
 */
import { env } from '$env/dynamic/private';
import { db } from '$lib/db';
import { computeBadges, aggregateBadgesByCategory, type Stats } from '$lib/badges';
import { computeBreederRank } from '$lib/breederRank';
import { discordFetch } from '$lib/discordFetch';

const API = 'https://discord.com/api/v10';

// Ladders: a survivor holds at most ONE role from each ladder (their highest).
export const RANK_ROLES: Record<string, string> = {
	beach_bob: 'Breeder: Beach Bob',
	primitive_tamer: 'Breeder: Primitive Tamer',
	bloodline_keeper: 'Breeder: Bloodline Keeper',
	mutation_hunter: 'Breeder: Mutation Hunter',
	alpha_line: 'Breeder: Alpha Line',
	element_forged: 'Breeder: Element Forged',
	ascendant: 'Breeder: Ascendant',
	homo_deus: 'Breeder: Homo Deus'
};
export const BOSS_READY_ROLES: Record<string, string> = {
	gamma: 'Boss Ready: Gamma',
	beta: 'Boss Ready: Beta',
	alpha: 'Boss Ready: Alpha',
	titan: 'Boss Ready: Titan'
};
// Standalone roles (not ladders). Prefixed "TekOS" so they can never collide with a
// hand-made server role of the same name — TekOS adds AND removes managed roles.
export const VERIFIED_ROLE = 'TekOS Verified Survivor';
export const TRIBE_LEADER_ROLE = 'TekOS Tribe Leader';

const ROLE_COLORS: Record<string, number> = {
	[VERIFIED_ROLE]: 0x22d3ee, [TRIBE_LEADER_ROLE]: 0xf97316,
	'Breeder: Beach Bob': 0xc2a878, 'Breeder: Primitive Tamer': 0xb08d57, 'Breeder: Bloodline Keeper': 0xa8b3bd,
	'Breeder: Mutation Hunter': 0x8fd3ff, 'Breeder: Alpha Line': 0xf2c14e, 'Breeder: Element Forged': 0xff7a45,
	'Breeder: Ascendant': 0x7df9ff, 'Breeder: Homo Deus': 0xd36bff,
	'Boss Ready: Gamma': 0x57d977, 'Boss Ready: Beta': 0x4aa3ff, 'Boss Ready: Alpha': 0xff4d4d, 'Boss Ready: Titan': 0xffd700
};
export const MANAGED_ROLES = [...Object.values(RANK_ROLES), ...Object.values(BOSS_READY_ROLES), VERIFIED_ROLE, TRIBE_LEADER_ROLE];

export function roleSyncEnabled(): boolean {
	return !!(env.DISCORD_BOT_TOKEN && env.DISCORD_GUILD_ID);
}

async function discord(method: string, path: string, body?: unknown): Promise<Response> {
	const init: RequestInit = {
		method,
		headers: {
			Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`,
			'Content-Type': 'application/json',
			'X-Audit-Log-Reason': 'TekOS role sync'
		},
		body: body === undefined ? undefined : JSON.stringify(body),
		signal: AbortSignal.timeout(8000)
	};
	let res = await discordFetch(`${API}${path}`, init);
	if (res.status === 429) {
		// One polite retry after Discord's requested wait (capped at 5s).
		const wait = Math.min(5, Number((await res.json().catch(() => ({}))).retry_after ?? 1));
		await new Promise(r => setTimeout(r, wait * 1000));
		res = await discordFetch(`${API}${path}`, init);
	}
	return res;
}

// Guild roles change rarely — cache name → id for 5 minutes.
let roleCache: { at: number; byName: Map<string, string> } | null = null;
let inflight: Promise<Map<string, string>> | null = null;
function guildRoleIds(): Promise<Map<string, string>> {
	if (roleCache && Date.now() - roleCache.at < 5 * 60 * 1000) return Promise.resolve(roleCache.byName);
	// One fetch/create at a time, so simultaneous syncs can't create duplicate roles.
	inflight ??= loadGuildRoles().finally(() => { inflight = null; });
	return inflight;
}
async function loadGuildRoles(): Promise<Map<string, string>> {
	const res = await discord('GET', `/guilds/${env.DISCORD_GUILD_ID}/roles`);
	if (!res.ok) throw new Error(`Could not read server roles (${res.status})`);
	const roles = (await res.json()) as Array<{ id: string; name: string }>;
	const byName = new Map(roles.filter(r => MANAGED_ROLES.includes(r.name)).map(r => [r.name, r.id]));
	// First run: create any TekOS role that doesn't exist yet. New roles land at the bottom
	// of the list, under the bot's own role, so the bot can hand them out.
	for (const name of MANAGED_ROLES) {
		if (byName.has(name)) continue;
		const c = await discord('POST', `/guilds/${env.DISCORD_GUILD_ID}/roles`, { name, color: ROLE_COLORS[name] ?? 0, hoist: false, mentionable: false });
		if (c.ok) byName.set(name, ((await c.json()) as { id: string }).id);
	}
	roleCache = { at: Date.now(), byName };
	return byName;
}

/** Which managed role names this survivor has earned right now. */
export async function earnedRoleNames(userId: number): Promise<string[]> {
	const rows = await db.creature.findMany({ where: { userId }, select: { data: true } });
	const creatures = rows.map(r => {
		const d = r.data as Record<string, unknown>;
		return {
			species: String(d.species ?? 'Unknown'),
			baseStats: (d.baseStats as Stats) ?? {},
			mutations: (d.mutations as Stats) ?? {},
			domestic: (d.domestic as Stats) ?? {}
		};
	});

	// Everyone who links Discord and syncs is a verified TekOS survivor.
	const out: string[] = [VERIFIED_ROLE];
	const leads = await db.tribe.findFirst({ where: { ownerUserId: userId }, select: { id: true } });
	if (leads) out.push(TRIBE_LEADER_ROLE);

	const wall = aggregateBadgesByCategory(creatures);
	const rank = computeBreederRank(wall.bloodline as Array<{ species: string; tier: 'bronze' | 'silver' | 'gold' | 'diamond' }>);
	if (rank.current) out.push(RANK_ROLES[rank.current.id]);

	const order = { gamma: 1, beta: 2, alpha: 3, titan: 4 } as const;
	let best: keyof typeof order | null = null;
	for (const c of creatures) {
		const t = computeBadges(c.baseStats, c.mutations, c.species, c.domestic).bossReady;
		if (t && (!best || order[t] > order[best])) best = t;
	}
	if (best) out.push(BOSS_READY_ROLES[best]);
	return out.filter(Boolean);
}

export type SyncResult =
	| { ok: true; added: string[]; removed: string[]; missingRoles: string[] }
	| { ok: false; reason: 'disabled' | 'not_linked' | 'not_in_server' | 'discord_error'; message: string };

/**
 * Bring one survivor's managed roles in line with what they've earned.
 * Pass `strip: true` to remove every managed role (used on unlink / account delete).
 */
export async function syncDiscordRoles(userId: number, opts: { strip?: boolean; discordId?: string } = {}): Promise<SyncResult> {
	if (!roleSyncEnabled()) return { ok: false, reason: 'disabled', message: 'Discord role sync is not set up on this server yet.' };
	const discordId = opts.discordId ?? (await db.user.findUnique({ where: { id: userId }, select: { discordId: true } }))?.discordId;
	if (!discordId) return { ok: false, reason: 'not_linked', message: 'Link your Discord account first.' };

	try {
		const ids = await guildRoleIds();
		const memberRes = await discord('GET', `/guilds/${env.DISCORD_GUILD_ID}/members/${discordId}`);
		if (memberRes.status === 404) return { ok: false, reason: 'not_in_server', message: 'Join the community Discord server first, then sync again.' };
		if (!memberRes.ok) return { ok: false, reason: 'discord_error', message: `Discord said no (${memberRes.status}).` };
		const member = (await memberRes.json()) as { roles: string[] };
		const has = new Set(member.roles);

		const want = new Set(opts.strip ? [] : await earnedRoleNames(userId));
		const added: string[] = [];
		const removed: string[] = [];
		const missingRoles = MANAGED_ROLES.filter(n => !ids.has(n));

		for (const name of MANAGED_ROLES) {
			const roleId = ids.get(name);
			if (!roleId) continue;
			const path = `/guilds/${env.DISCORD_GUILD_ID}/members/${discordId}/roles/${roleId}`;
			if (want.has(name) && !has.has(roleId)) {
				const r = await discord('PUT', path);
				if (r.ok) added.push(name);
				else if (r.status === 403) return { ok: false, reason: 'discord_error', message: 'The TekOS bot needs Manage Roles, and its role must be above the TekOS roles.' };
			} else if (!want.has(name) && has.has(roleId)) {
				const r = await discord('DELETE', path);
				if (r.ok) removed.push(name);
			}
		}
		return { ok: true, added, removed, missingRoles };
	} catch (e) {
		return { ok: false, reason: 'discord_error', message: (e as Error).message || 'Discord request failed.' };
	}
}

/** Sync now, skipping the 10-minute throttle — for events that change roles (login, tribe owner changes). Never blocks. */
export function syncRolesSoon(userId: number): void {
	if (!roleSyncEnabled()) return;
	lastAuto.set(userId, Date.now());
	syncDiscordRoles(userId).catch(() => {});
}

// Background sync from page loads: at most once per 10 minutes per survivor, never blocks the page.
const lastAuto = new Map<number, number>();
export function autoSyncDiscordRoles(userId: number): void {
	if (!roleSyncEnabled()) return;
	const now = Date.now();
	if (now - (lastAuto.get(userId) ?? 0) < 10 * 60 * 1000) return;
	lastAuto.set(userId, now);
	syncDiscordRoles(userId).catch(() => {});
}
