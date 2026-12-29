// Slash commands + button/modal handling for the TekOS Discord bot.
// Discord POSTs every interaction to /api/discord/interactions; we must answer within 3 s
// (so these need the always-on Render plan to be reliable — see CLAUDE.md "Always-on features").
import { env } from '$env/dynamic/private';
import { Prisma } from '@prisma/client';
import { db } from '$lib/db';
import { canViewVault, canViewProfile } from '$lib/privacy';
import { aggregateBadgesByCategory, computeBadges, getStat, type Stats } from '$lib/badges';
import { computeBreederRank } from '$lib/breederRank';
import { createOffer, respondToOffer } from '$lib/offers';
import { botApi, botConfigured, siteUrl } from './api';
import { EPHEMERAL, COLORS, badgeLine, button, clean, linkButton, nextBadgeLine, row, tameEmbed } from './embeds';
import { BOSSES } from '$lib/bosses';
import { rateLimit } from '$lib/rateLimit';
import { addReminder, cancelReminder } from './remind';
import { pickServer, populationEmbed, savedServers, serverEmbed } from './servers';
import { randomTame, searchSpecies, speciesEmbed } from './species';
import { listingEmbed } from './trades';

const BEST_STATS = ['Health', 'Stamina', 'Oxygen', 'Food', 'Weight', 'Melee'] as const;

// ── command definitions (guild commands, registered on server start) ─────────
// Every reply is private to the person who typed it, except /share (Casper, 2026-12-29).
const text = (name: string, description: string, required = true, autocomplete = false, max_length = 100) => ({ type: 3, name, description, required, autocomplete, max_length });
export const COMMANDS = [
	{ name: 'tame', description: 'Look up a creature: taming, saddle, spawn maps and more', type: 1, options: [text('species', 'Which creature', true, true)] },
	{
		name: 'vault', description: 'See a tame from your TekOS vault', type: 1,
		options: [text('name', 'Tame name', true, true), { type: 6, name: 'owner', description: "Someone else's vault (if they allow it)", required: false }]
	},
	{ name: 'share', description: 'Show one of your tames to everyone in this channel', type: 1, options: [text('name', 'Tame name', true, true)] },
	{
		name: 'best', description: 'Your top tames for a species', type: 1,
		options: [
			text('species', 'Which species', true, true),
			{ type: 3, name: 'stat', description: 'Rank by one stat (defaults to all of them)', required: false, choices: BEST_STATS.map(k => ({ name: k, value: k })) }
		]
	},
	{
		name: 'market', description: 'Search open Marketplace listings', type: 1,
		options: [
			text('search', 'Species, tame name or item (leave empty for the newest)', false),
			{ type: 3, name: 'type', description: 'For trade, or people looking to buy', required: false, choices: [{ name: 'For trade', value: 'sell' }, { name: 'Looking for', value: 'buy' }] }
		]
	},
	{ name: 'boss', description: 'Tributes, level requirements and your Boss Ready tames', type: 1, options: [text('boss', 'Which boss', true, true)] },
	{ name: 'server', description: 'Map, players and status for one of your saved servers', type: 1, options: [text('name', 'Which server', false, true)] },
	{ name: 'population', description: 'Current players on all your saved servers', type: 1 },
	{
		name: 'remind', description: 'Get a DM reminder later', type: 1,
		options: [text('what', 'What to remind you about', true, false, 300), text('in', 'How long from now, like 45m, 3h 20m or 1d', true, false, 40)]
	},
	{ name: 'roulette', description: 'Pick a random creature to go tame', type: 1 },
	{ name: 'badges', description: "Show a survivor's Breeder Rank and badges", type: 1, options: [{ type: 6, name: 'survivor', description: 'Who (defaults to you)', required: false }] },
	{ name: 'link', description: 'Link your Discord account to TekOS', type: 1 },
	{ name: 'help', description: 'What the TekOS bot can do', type: 1 }
];

let registered = false;
/** Bulk-overwrite the guild's commands (idempotent). Called once per server start. */
export async function registerCommands(): Promise<void> {
	if (registered || !botConfigured() || !env.DISCORD_GUILD_ID) return;
	registered = true;
	// Until launch only server admins see the commands. Set DISCORD_COMMANDS_PUBLIC=1 to open them to everyone.
	const access = { default_member_permissions: env.DISCORD_COMMANDS_PUBLIC === '1' ? null : '0' };
	const res = await botApi('PUT', `/applications/${env.DISCORD_CLIENT_ID}/guilds/${env.DISCORD_GUILD_ID}/commands`, COMMANDS.map(c => ({ ...c, ...access })));
	if (res.ok) console.log('[discord-bot] slash commands registered');
	else { registered = false; console.warn('[discord-bot] command registration failed', res.status, '— does the bot have the applications.commands scope in this server?'); }
}

// ── helpers ──────────────────────────────────────────────────────────────────
type Interaction = {
	type: number;
	data?: {
		name?: string; custom_id?: string;
		options?: Array<{ name: string; value?: string | number; focused?: boolean }>;
		resolved?: { users?: Record<string, { id: string; username: string; global_name?: string | null }> };
		components?: Array<{ components: Array<{ custom_id: string; value: string }> }>;
	};
	member?: { user: { id: string; username: string } };
	user?: { id: string; username: string };
	guild_id?: string;
	application_id?: string;
	token?: string;
};
type Reply = Record<string, unknown>;

const say = (content: string, ephemeral = true): Reply => ({ type: 4, data: { content, flags: ephemeral ? EPHEMERAL : 0, allowed_mentions: { parse: [] } } });
const show = (embeds: unknown[], ephemeral = true, extra: Record<string, unknown> = {}): Reply => ({ type: 4, data: { embeds, flags: ephemeral ? EPHEMERAL : 0, allowed_mentions: { parse: [] }, ...extra } });
const opt = (i: Interaction, name: string) => i.data?.options?.find(o => o.name === name)?.value;
const discordUserOf = (i: Interaction) => i.member?.user ?? i.user ?? null;

async function tekosUserFor(discordId: string) {
	return db.user.findUnique({ where: { discordId }, select: { id: true, nickname: true, discordName: true } });
}
const display = (u: { nickname: string | null; discordName: string | null }) => u.nickname ?? u.discordName ?? 'a survivor';
const notLinked = (who = 'You') => say(`${who} haven't linked a TekOS account yet. Use **/link** to connect it.`);

/** Escape % and _ for ILIKE. */
const likeEscape = (s: string) => s.replace(/[\\%_]/g, m => '\\' + m);

async function findTames(ownerId: number, q: string, limit: number) {
	const pat = '%' + likeEscape(q.trim()) + '%';
	return db.$queryRaw<Array<{ id: number; data: Record<string, unknown> }>>`
		SELECT id, data FROM creatures
		WHERE user_id = ${ownerId} AND data->>'name' ILIKE ${pat}
		ORDER BY (lower(data->>'name') = lower(${q.trim()})) DESC, length(data->>'name'), id DESC
		LIMIT ${limit}`;
}

// ── /link ────────────────────────────────────────────────────────────────────
async function cmdLink(i: Interaction): Promise<Reply> {
	const du = discordUserOf(i);
	if (!du) return say('Something went wrong reading your Discord account.');
	const u = await tekosUserFor(du.id);
	if (u) return say(`✅ This Discord account is linked to **${clean(display(u), 40)}** on TekOS. Your roles sync from your vault automatically.`);
	return {
		type: 4,
		data: {
			flags: EPHEMERAL,
			content: 'Sign in to TekOS with Discord to link this account. New here? The same button creates your TekOS account.',
			components: [row(linkButton('Link with Discord', `${siteUrl()}/api/auth/discord/start`))]
		}
	};
}

// ── /tame + /roulette (species info, no account needed) ───────────────────────
async function cmdTame(i: Interaction): Promise<Reply> {
	const q = String(opt(i, 'species') ?? '').trim();
	const hits = q ? await searchSpecies(q, 6) : [];
	const embed = hits.length ? await speciesEmbed(hits[0]) : null;
	if (!embed) return say(`I don't know a creature called "${clean(q, 40)}". Pick one from the suggestions. Looking for one of your own tames? That's **/vault** now.`);
	const exact = [hits[0], embed.title].some(n => n.toLowerCase().endsWith(q.toLowerCase()));
	return show([embed], true, !exact && hits.length > 1 ? { content: `Also: ${hits.slice(1).join(', ')}` } : {});
}

async function cmdRoulette(): Promise<Reply> {
	return show([await speciesEmbed(await randomTame())], true, { content: '🎲 Go tame one of these:' });
}

// ── /vault + /share (saved tames) ─────────────────────────────────────────────
type TameRow = { id: number; data: Record<string, unknown> };

/** Suggestions send "id:123" so two tames with the same name can't be mixed up; typed names work too. */
async function lookUpTames(ownerId: number, q: string): Promise<TameRow[]> {
	const id = q.match(/^id:(\d{1,9})$/)?.[1];
	if (!id) return findTames(ownerId, q, 5);
	const c = await db.creature.findFirst({ where: { id: Number(id), userId: ownerId }, select: { id: true, data: true } });
	return c ? [{ id: c.id, data: c.data as Record<string, unknown> }] : [];
}

/** Whose vault: mine, or the owner option's if they allow it. */
async function vaultOwner(i: Interaction, discordId: string) {
	const me = await tekosUserFor(discordId);
	const ownerDiscord = opt(i, 'owner') as string | undefined;
	if (!ownerDiscord || ownerDiscord === discordId) return me ? { owner: me, mine: true } : { error: notLinked() };
	const owner = await tekosUserFor(ownerDiscord);
	if (!owner) return { error: say("That survivor hasn't linked a TekOS account.") };
	if (!(await canViewVault(me?.id ?? null, owner.id))) return { error: say(`**${clean(display(owner), 40)}** keeps their vault private.`) };
	return { owner, mine: false };
}

async function cmdVault(i: Interaction, discordId: string): Promise<Reply> {
	const v = await vaultOwner(i, discordId);
	if (v.error) return v.error;
	const q = String(opt(i, 'name') ?? '').trim();
	const rows = q ? await lookUpTames(v.owner.id, q) : [];
	if (!rows.length) return say(`No tame named "${clean(q, 40)}" in ${v.mine ? 'your' : `${clean(display(v.owner), 40)}'s`} vault.`);
	const embed = tameEmbed(rows[0].data, display(v.owner));
	const next = nextBadgeLine(rows[0].data);
	if (next) embed.fields.push({ name: 'Next badge', value: next });
	const exact = q.startsWith('id:') || String(rows[0].data.name ?? '').toLowerCase() === q.toLowerCase();
	const content = !exact && rows.length > 1 ? 'Closest matches: ' + rows.slice(1).map(r => `**${clean(r.data.name, 30)}** (${clean(r.data.species, 20)})`).join(', ') : '';
	return show([embed], true, { content });
}

/** The one public reply. Own tames only, whatever vaults they can see. */
async function cmdShare(i: Interaction, discordId: string): Promise<Reply> {
	const me = await tekosUserFor(discordId);
	if (!me) return notLinked();
	const q = String(opt(i, 'name') ?? '').trim();
	const rows = q ? await lookUpTames(me.id, q) : [];
	if (!rows.length) return say(`No tame named "${clean(q, 40)}" in your vault.`);
	// A half-typed name could post the wrong tame for everyone to see.
	const exact = q.startsWith('id:') || String(rows[0].data.name ?? '').toLowerCase() === q.toLowerCase();
	if (!exact) return say('Nothing posted. Pick the tame from the suggestions so the right one goes up. Closest: ' + rows.map(r => `**${clean(r.data.name, 30)}** (${clean(r.data.species, 20)})`).join(', '));
	if (rateLimit(`bot-share:${me.id}`, 5, 60_000)) return say("That's a lot of sharing. Give it a minute.");
	return show([tameEmbed(rows[0].data, display(me))], false);
}

// ── /best ─────────────────────────────────────────────────────────────────────
const STAT_KEY = { Health: 'HP', Stamina: 'STA', Oxygen: 'OXY', Food: 'FOOD', Weight: 'WGT', Melee: 'MEL' } as const;

async function cmdBest(i: Interaction, discordId: string): Promise<Reply> {
	const me = await tekosUserFor(discordId);
	if (!me) return notLinked();
	const species = String(opt(i, 'species') ?? '').trim();
	const stat = BEST_STATS.find(s => s === opt(i, 'stat'));
	const rows = await db.$queryRaw<TameRow[]>`
		SELECT id, data FROM creatures WHERE user_id = ${me.id} AND lower(data->>'species') = lower(${species})`;
	if (!rows.length) return say(`You don't have any "${clean(species, 40)}" in your vault. Pick a species from the suggestions.`);
	const points = (d: Record<string, unknown>, k: (typeof BEST_STATS)[number]) => getStat(d.baseStats as Stats, STAT_KEY[k]) + getStat(d.mutations as Stats, STAT_KEY[k]);
	const total = (d: Record<string, unknown>) => BEST_STATS.reduce((a, k) => a + points(d, k), 0);
	const ranked = rows.map(r => ({ d: r.data, all: total(r.data), score: stat ? points(r.data, stat) : total(r.data) }))
		.sort((a, b) => b.score - a.score || b.all - a.all).slice(0, 5);
	const line = (r: (typeof ranked)[number], n: number) => {
		const g = String(r.d.gender ?? '');
		const badges = badgeLine(r.d);
		return `**${n + 1}. ${clean(r.d.name || 'Unnamed', 40)}**${/^m/i.test(g) ? ' ♂' : /^f/i.test(g) ? ' ♀' : ''} · **${r.score}** ${stat ?? 'total'}\n`
			+ `HP ${points(r.d, 'Health')} · STA ${points(r.d, 'Stamina')} · OXY ${points(r.d, 'Oxygen')} · FOOD ${points(r.d, 'Food')} · WGT ${points(r.d, 'Weight')} · MEL ${points(r.d, 'Melee')}`
			+ (badges ? `\n${badges}` : '');
	};
	return show([{
		title: `Your best ${clean(rows[0].data.species, 60)}${stat ? ` for ${stat}` : ''}`,
		description: ranked.map(line).join('\n\n'),
		color: COLORS.purple,
		footer: { text: `${rows.length} in your vault. Points are wild + mutation levels, what a baby can inherit.` }
	}]);
}

// ── /market ───────────────────────────────────────────────────────────────────
async function cmdMarket(i: Interaction, discordId: string): Promise<Reply> {
	const q = String(opt(i, 'search') ?? '').trim();
	const type = opt(i, 'type');
	const pat = '%' + likeEscape(q) + '%';
	const where = Prisma.sql`status = 'open'
		AND (${q} = '' OR creature_data->>'species' ILIKE ${pat} OR creature_data->>'name' ILIKE ${pat} OR metadata->>'item' ILIKE ${pat} OR metadata->>'wantedSpecies' ILIKE ${pat} OR wanted ILIKE ${pat})
		AND (${type === 'buy' || type === 'sell' ? type : ''} = '' OR COALESCE(metadata->>'direction', 'sell') = ${String(type ?? '')})`;
	const [ids, [{ count }], me] = await Promise.all([
		db.$queryRaw<Array<{ id: number }>>(Prisma.sql`SELECT id FROM trades WHERE ${where} ORDER BY created_at DESC, id DESC LIMIT 5`),
		db.$queryRaw<Array<{ count: number }>>(Prisma.sql`SELECT count(*)::int AS count FROM trades WHERE ${where}`),
		tekosUserFor(discordId)
	]);
	if (!ids.length) return say(q ? `No open listings match "${clean(q, 40)}".` : 'No open listings right now.');
	const trades = await db.trade.findMany({ where: { id: { in: ids.map(x => x.id) } }, include: { user: { select: { nickname: true, discordName: true } } }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] });
	const embeds = trades.map((t, n) => { const e = listingEmbed(t, display(t.user)); return { ...e, title: `${n + 1}. ${e.title}`.slice(0, 256) }; });
	const buttons = trades.map((t, n) => (t.userId === me?.id ? button(`${n + 1} is yours`, `tm:${t.id}`, 2, true) : button(`Offer on ${n + 1}`, `tm:${t.id}`, 1)));
	return show(embeds, true, { content: count > embeds.length ? `Newest ${embeds.length} of ${count} listings. Search to narrow it down.` : `${count} listing${count === 1 ? '' : 's'}`, components: [row(...buttons)] });
}

// ── /boss ─────────────────────────────────────────────────────────────────────
const LIVE_BOSSES = BOSSES.filter(b => b.kind !== 'soon');
const TIER_ORDER = { titan: 4, alpha: 3, beta: 2, gamma: 1 } as const;
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function findBosses(q: string) {
	const n = q.trim().toLowerCase();
	const hit = LIVE_BOSSES.filter(b => b.id === n || `${b.name} ${b.map}`.toLowerCase().includes(n));
	return hit.sort((a, b) => Number(b.id === n || b.name.toLowerCase() === n) - Number(a.id === n || a.name.toLowerCase() === n));
}

async function cmdBoss(i: Interaction, discordId: string): Promise<Reply> {
	const q = String(opt(i, 'boss') ?? '');
	const b = q.trim() ? findBosses(q)[0] : undefined;
	if (!b) return say(`I don't know a boss called "${clean(q, 40)}". Pick one from the suggestions.`);
	const fields: Array<{ name: string; value: string; inline?: boolean }> = [];
	for (const t of ['gamma', 'beta', 'alpha'] as const) if (b.tribute?.[t]?.length) fields.push({ name: capital(t), value: b.tribute[t]!.join('\n').slice(0, 1024), inline: true });
	if (b.tributeNotes) fields.push({ name: 'How to start it', value: b.tributeNotes.slice(0, 1024) });
	fields.push({ name: 'Arena limit', value: `${b.maxPlayers ?? 10} survivors · ${b.maxTames ?? 10} tames` });

	const me = await tekosUserFor(discordId);
	if (!me) fields.push({ name: 'Your Boss Ready tames', value: 'Use **/link** to see yours here.' });
	else {
		const rows = await db.creature.findMany({ where: { userId: me.id }, select: { data: true } });
		const ready = rows.map(r => r.data as Record<string, unknown>).flatMap(d => {
			const tier = computeBadges(d.baseStats as Stats, d.mutations as Stats, String(d.species ?? ''), d.domestic as Stats).bossReady;
			return tier ? [{ d, tier }] : [];
		}).sort((x, y) => TIER_ORDER[y.tier] - TIER_ORDER[x.tier] || Number(y.d.level ?? 0) - Number(x.d.level ?? 0));
		const lines = ready.slice(0, 8).map(r => `**${capital(r.tier)}** · ${clean(r.d.name || 'Unnamed', 40)} (${clean(r.d.species, 30)})`);
		if (ready.length > 8) lines.push(`…and ${ready.length - 8} more`);
		fields.push({ name: `Your Boss Ready tames${ready.length ? ` (${ready.length})` : ''}`, value: lines.join('\n') || 'None yet. Health and Melee both need 75 points for Gamma Ready.' });
	}
	return show([{ title: `⚔️ ${b.name}`, description: `**${b.map}**\n${b.description}`, color: COLORS.red, fields }]);
}

// ── /server + /population ─────────────────────────────────────────────────────
const NO_SERVERS = "You don't have any servers saved. Add them on TekOS in **Settings → Cluster**.";

async function cmdServer(i: Interaction, discordId: string): Promise<Reply> {
	const me = await tekosUserFor(discordId);
	if (!me) return notLinked();
	const servers = await savedServers(me.id);
	if (!servers.length) return say(NO_SERVERS);
	const q = String(opt(i, 'name') ?? '');
	const s = pickServer(servers, q);
	if (!s) return say(q ? `"${clean(q, 60)}" isn't one of your saved servers. Pick one from the suggestions.` : 'Which one? Pick a server from the suggestions, or use **/population** to see them all.');
	return show([await serverEmbed(s)]);
}

async function cmdPopulation(discordId: string): Promise<Reply> {
	const me = await tekosUserFor(discordId);
	if (!me) return notLinked();
	const servers = await savedServers(me.id);
	return servers.length ? show([await populationEmbed(servers)]) : say(NO_SERVERS);
}

// ── /remind ───────────────────────────────────────────────────────────────────
async function cmdRemind(i: Interaction, discordId: string): Promise<Reply> {
	const r = await addReminder(discordId, String(opt(i, 'what') ?? ''), String(opt(i, 'in') ?? ''));
	if (!r.ok) return say(r.error);
	const unix = Math.floor(r.dueAt.getTime() / 1000);
	return {
		type: 4,
		data: {
			flags: EPHEMERAL, allowed_mentions: { parse: [] },
			content: `⏰ I'll DM you <t:${unix}:R> (<t:${unix}:f>): ${r.text}\nKeep DMs from server members on, or it can't reach you.`,
			components: [row(button('Cancel reminder', `rc:${r.id}`, 4))]
		}
	};
}

// ── /help ─────────────────────────────────────────────────────────────────────
function cmdHelp(): Reply {
	return show([{
		title: 'What I can do',
		description: COMMANDS.map(c => `**/${c.name}** · ${c.description}`).join('\n'),
		color: COLORS.blue,
		footer: { text: 'Only you see my replies, except /share, which posts for everyone.' }
	}]);
}

// ── suggestions while typing ──────────────────────────────────────────────────
async function suggestions(i: Interaction): Promise<Array<{ name: string; value: string }>> {
	const du = discordUserOf(i);
	const focused = i.data?.options?.find(o => o.focused);
	if (!du || !focused) return [];
	const q = String(focused.value ?? '').trim();
	const cmd = i.data?.name;
	const same = (v: string) => ({ name: v.slice(0, 100), value: v.slice(0, 100) });
	if (cmd === 'tame') return (await searchSpecies(q)).map(same);
	if (cmd === 'boss') return findBosses(q).slice(0, 25).map(b => ({ name: `${b.name} · ${b.map}`.slice(0, 100), value: b.id }));

	if (cmd === 'vault') {
		const v = await vaultOwner(i, du.id);
		return v.error ? [] : tameChoices(await findTames(v.owner.id, q, 25));
	}
	const me = await tekosUserFor(du.id);
	if (!me) return [];
	if (cmd === 'share') return tameChoices(await findTames(me.id, q, 25));
	if (cmd === 'best') {
		const pat = '%' + likeEscape(q) + '%';
		const rows = await db.$queryRaw<Array<{ species: string; n: number }>>`
			SELECT data->>'species' AS species, count(*)::int AS n FROM creatures
			WHERE user_id = ${me.id} AND data->>'species' ILIKE ${pat}
			GROUP BY 1 ORDER BY n DESC, 1 LIMIT 25`;
		return rows.filter(r => r.species).map(r => ({ name: `${r.species} (${r.n})`.slice(0, 100), value: r.species.slice(0, 100) }));
	}
	if (cmd === 'server') return (await savedServers(me.id)).map(s => String(s.name).trim()).filter(n => n.toLowerCase().includes(q.toLowerCase())).slice(0, 25).map(same);
	return [];
}

const tameChoices = (rows: TameRow[]) => rows.map(r => ({
	name: `${String(r.data.name ?? 'Unnamed').slice(0, 60)} — ${String(r.data.species ?? '?')} Lvl ${Number(r.data.level) || '?'}`.slice(0, 100),
	value: `id:${r.id}`
}));

// ── /badges ──────────────────────────────────────────────────────────────────
async function cmdBadges(i: Interaction): Promise<Reply> {
	const du = discordUserOf(i);
	if (!du) return say('Something went wrong reading your Discord account.');
	const me = await tekosUserFor(du.id);
	const targetDiscord = (opt(i, 'survivor') as string | undefined) ?? du.id;
	const target = targetDiscord === du.id ? me : await tekosUserFor(targetDiscord);
	if (!target) return targetDiscord === du.id ? notLinked() : say("That survivor hasn't linked a TekOS account.");
	if (target.id !== me?.id && !(await canViewProfile(me?.id ?? null, target.id))) return say(`**${clean(display(target), 40)}** keeps their profile private.`);

	const rows = await db.creature.findMany({ where: { userId: target.id }, select: { data: true } });
	const tames = rows.map(r => {
		const d = r.data as Record<string, unknown>;
		return { species: String(d.species ?? ''), baseStats: d.baseStats as Stats, mutations: d.mutations as Stats, domestic: d.domestic as Stats };
	});
	const wall = aggregateBadgesByCategory(tames);
	const rank = computeBreederRank(wall.bloodline as Array<{ species: string; tier: 'bronze' | 'silver' | 'gold' | 'diamond' }>);
	const order = { gamma: 1, beta: 2, alpha: 3, titan: 4 } as const;
	const tally = { bloodline: {} as Record<string, number>, boss: {} as Record<string, number>, underdog: {} as Record<string, number> };
	let best: keyof typeof order | null = null;
	for (const t of tames) {
		const b = computeBadges(t.baseStats, t.mutations, t.species, t.domestic);
		if (b.bloodline) tally.bloodline[b.bloodline] = (tally.bloodline[b.bloodline] ?? 0) + 1;
		if (b.bossReady) { tally.boss[b.bossReady] = (tally.boss[b.bossReady] ?? 0) + 1; if (!best || order[b.bossReady] > order[best]) best = b.bossReady; }
		if (b.underdog) tally.underdog[b.underdog] = (tally.underdog[b.underdog] ?? 0) + 1;
	}
	const list = (m: Record<string, number>) => Object.entries(m).map(([k, v]) => `${k.charAt(0).toUpperCase() + k.slice(1)} ×${v}`).join(' · ') || '—';
	const rankName = rank.current?.name ?? 'Unranked';
	return {
		type: 4,
		data: {
			flags: EPHEMERAL,
			allowed_mentions: { parse: [] },
			embeds: [{
				title: `${clean(display(target), 40)}'s badges`,
				color: COLORS.purple,
				fields: [
					{ name: 'Breeder Rank', value: clean(rankName, 60), inline: true },
					{ name: 'Best Boss Ready', value: best ? best.charAt(0).toUpperCase() + best.slice(1) : '—', inline: true },
					{ name: 'Tames', value: String(tames.length), inline: true },
					{ name: '🩸 Bloodline', value: list(tally.bloodline) },
					{ name: '⚔️ Boss Ready', value: list(tally.boss) },
					{ name: '🐾 Underdog', value: list(tally.underdog) }
				]
			}]
		}
	};
}

// ── buttons + modal ──────────────────────────────────────────────────────────
async function onComponent(i: Interaction): Promise<Reply> {
	const id = i.data?.custom_id ?? '';
	const du = discordUserOf(i);
	if (!du) return say('Something went wrong reading your Discord account.');
	const [kind, raw] = id.split(':');
	const num = Number(raw);
	if (!Number.isInteger(num) || num <= 0) return say('That button is out of date.');

	if (kind === 'rc') { // cancel a reminder
		const gone = await cancelReminder(du.id, num);
		return { type: 7, data: { content: gone ? 'Reminder cancelled.' : 'That reminder was already sent or cancelled.', components: [] } };
	}

	if (kind === 'tm') { // "Make an offer" on a trade card → modal
		const me = await tekosUserFor(du.id);
		if (!me) return notLinked();
		const trade = await db.trade.findUnique({ where: { id: num }, select: { userId: true, status: true } });
		if (!trade || trade.status !== 'open') return say('This listing is closed.');
		if (trade.userId === me.id) return say("That's your own listing.");
		return {
			type: 9,
			data: {
				custom_id: `to:${num}`,
				title: 'Make an offer',
				components: [
					row({ type: 4, custom_id: 'price', label: 'What are you offering?', style: 1, max_length: 200, required: true, placeholder: 'e.g. 3 Rex eggs + 2k element' }),
					row({ type: 4, custom_id: 'message', label: 'Message (optional)', style: 2, max_length: 1000, required: false })
				]
			}
		};
	}

	if (kind === 'oa' || kind === 'od') { // seller's Accept / Decline in a DM
		const me = await tekosUserFor(du.id);
		if (!me) return notLinked();
		const r = await respondToOffer(me.id, num, kind === 'oa' ? 'accept' : 'decline');
		const note = r.ok ? (r.status === 'accepted' ? '✅ **Accepted.** The buyer has been told. Message them on TekOS to set up the trade.' : '**Declined.** The buyer has been told.') : r.error;
		// update the DM in place and remove the buttons
		return { type: 7, data: { content: note, components: [row(linkButton('Open on TekOS', `${siteUrl()}/marketplace?tab=offers`))] } };
	}
	return say('That button is out of date.');
}

async function onModal(i: Interaction): Promise<Reply> {
	const id = i.data?.custom_id ?? '';
	const du = discordUserOf(i);
	if (!du || !id.startsWith('to:')) return say('That form is out of date.');
	const me = await tekosUserFor(du.id);
	if (!me) return notLinked();
	const fields = Object.fromEntries((i.data?.components ?? []).flatMap(r => r.components).map(c => [c.custom_id, c.value]));
	const r = await createOffer(me.id, Number(id.slice(3)), { offeredPrice: fields.price, message: fields.message }, 'discord');
	return say(r.ok ? '✅ Offer sent. The seller will see it on TekOS (and by DM if they have Discord linked).' : r.error);
}

// ── entry ────────────────────────────────────────────────────────────────────
async function runCommand(i: Interaction): Promise<Reply> {
	const du = discordUserOf(i);
	if (!du) return say('Something went wrong reading your Discord account.');
	switch (i.data?.name) {
		case 'tame': return cmdTame(i);
		case 'vault': return cmdVault(i, du.id);
		case 'share': return cmdShare(i, du.id);
		case 'best': return cmdBest(i, du.id);
		case 'market': return cmdMarket(i, du.id);
		case 'boss': return cmdBoss(i, du.id);
		case 'server': return cmdServer(i, du.id);
		case 'population': return cmdPopulation(du.id);
		case 'remind': return cmdRemind(i, du.id);
		case 'roulette': return cmdRoulette();
		case 'badges': return cmdBadges(i);
		case 'link': return cmdLink(i);
		case 'help': return cmdHelp();
		default: return say('Unknown command.');
	}
}

const OOPS = 'Something went wrong on the TekOS side. Try again in a moment.';
const wait = (ms: number) => new Promise<null>(r => setTimeout(() => r(null), ms));

/**
 * Discord drops a command that isn't answered in 3 s, and a fresh server list can take longer than that.
 * Slow ones answer "thinking…" (privately) and fill in the reply when it's ready.
 */
async function answer(i: Interaction): Promise<Reply> {
	const work = runCommand(i);
	// /share can't wait this way: the "thinking…" message fixes whether the reply is public.
	if (!i.token || !i.application_id || i.data?.name === 'share') return work;
	const quick = await Promise.race([work, wait(1800)]);
	if (quick) return quick;
	void work.catch(e => { console.error('[discord-bot] slow command failed:', (e as Error).message); return say(OOPS); }).then(async r => {
		const { flags: _private, ...data } = r.data as Record<string, unknown>;
		const path = `/webhooks/${i.application_id}/${i.token}/messages/@original`;
		const res = await botApi('PATCH', path, data);
		if (res.status === 404) { await wait(1500); await botApi('PATCH', path, data); } // finished before Discord had our "thinking…"
	}).catch(() => {});
	return { type: 5, data: { flags: EPHEMERAL } };
}

export async function handleInteraction(i: Interaction): Promise<Reply> {
	switch (i.type) {
		case 1: return { type: 1 }; // PING
		case 2: return answer(i);
		case 3: return onComponent(i);
		case 4: return { type: 8, data: { choices: await suggestions(i).catch(() => []) } };
		case 5: return onModal(i);
		default: return say('Unsupported interaction.');
	}
}
