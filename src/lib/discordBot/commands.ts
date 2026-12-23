// Slash commands + button/modal handling for the TekOS Discord bot.
// Discord POSTs every interaction to /api/discord/interactions; we must answer within 3 s
// (so these need the always-on Render plan to be reliable — see CLAUDE.md "Always-on features").
import { env } from '$env/dynamic/private';
import { db } from '$lib/db';
import { canViewVault, canViewProfile } from '$lib/privacy';
import { aggregateBadgesByCategory, computeBadges, type Stats } from '$lib/badges';
import { computeBreederRank } from '$lib/breederRank';
import { createOffer, respondToOffer } from '$lib/offers';
import { botApi, botConfigured, siteUrl } from './api';
import { EPHEMERAL, COLORS, clean, tameEmbed, linkButton, row } from './embeds';

// ── command definitions (guild commands, registered on server start) ─────────
export const COMMANDS = [
	{ name: 'link', description: 'Link your Discord account to TekOS', type: 1 },
	{
		name: 'tame', description: 'Show a tame from a TekOS vault', type: 1,
		options: [
			{ type: 3, name: 'name', description: 'Tame name (suggestions come from your vault)', required: true, autocomplete: true, max_length: 80 },
			{ type: 6, name: 'owner', description: "Someone else's vault (if they allow it)", required: false }
		]
	},
	{
		name: 'badges', description: "Show a survivor's Breeder Rank and badges", type: 1,
		options: [{ type: 6, name: 'survivor', description: 'Who (defaults to you)', required: false }]
	}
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
};
type Reply = Record<string, unknown>;

const say = (content: string, ephemeral = true): Reply => ({ type: 4, data: { content, flags: ephemeral ? EPHEMERAL : 0, allowed_mentions: { parse: [] } } });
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

// ── /tame ────────────────────────────────────────────────────────────────────
async function cmdTame(i: Interaction): Promise<Reply> {
	const du = discordUserOf(i);
	if (!du) return say('Something went wrong reading your Discord account.');
	const me = await tekosUserFor(du.id);
	const ownerDiscord = opt(i, 'owner') as string | undefined;
	let owner = me;
	if (ownerDiscord && ownerDiscord !== du.id) {
		owner = await tekosUserFor(ownerDiscord);
		if (!owner) return say("That survivor hasn't linked a TekOS account.");
		if (!(await canViewVault(me?.id ?? null, owner.id))) return say(`**${clean(display(owner), 40)}** keeps their vault private.`);
	} else if (!me) return notLinked();
	const q = String(opt(i, 'name') ?? '').trim();
	if (!q) return say('Give a tame name, e.g. `/tame name:Big Red`.');
	const rows = await findTames(owner!.id, q, 5);
	if (!rows.length) return say(`No tame named "${clean(q, 40)}" in ${owner!.id === me?.id ? 'your' : `${clean(display(owner!), 40)}'s`} vault.`);
	const site = siteUrl();
	const embeds = [tameEmbed(rows[0].id, rows[0].data, display(owner!), site)];
	const exact = String(rows[0].data.name ?? '').toLowerCase() === q.toLowerCase();
	let content = '';
	if (!exact && rows.length > 1) content = 'Closest matches: ' + rows.slice(1).map(r => `**${clean(r.data.name, 30)}** (${clean(r.data.species, 20)})`).join(', ');
	return { type: 4, data: { content, embeds, allowed_mentions: { parse: [] } } };
}

async function autocompleteTame(i: Interaction): Promise<Reply> {
	const du = discordUserOf(i);
	const focused = i.data?.options?.find(o => o.focused);
	const empty = { type: 8, data: { choices: [] } };
	if (!du || !focused) return empty;
	const me = await tekosUserFor(du.id);
	const ownerDiscord = opt(i, 'owner') as string | undefined;
	let ownerId = me?.id ?? null;
	if (ownerDiscord && ownerDiscord !== du.id) {
		const o = await tekosUserFor(ownerDiscord);
		ownerId = o && (await canViewVault(me?.id ?? null, o.id)) ? o.id : null;
	}
	if (!ownerId) return empty;
	const rows = await findTames(ownerId, String(focused.value ?? ''), 25);
	return {
		type: 8,
		data: {
			choices: rows.map(r => {
				const name = String(r.data.name ?? 'Unnamed').slice(0, 80);
				const label = `${name} — ${String(r.data.species ?? '?')} Lvl ${Number(r.data.level) || '?'}`.slice(0, 100);
				return { name: label, value: name };
			})
		}
	};
}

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
			allowed_mentions: { parse: [] },
			embeds: [{
				title: `${clean(display(target), 40)}'s badges`,
				url: `${siteUrl()}/badges`,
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
export async function handleInteraction(i: Interaction): Promise<Reply> {
	switch (i.type) {
		case 1: return { type: 1 }; // PING
		case 2: {
			const name = i.data?.name;
			if (name === 'link') return cmdLink(i);
			if (name === 'tame') return cmdTame(i);
			if (name === 'badges') return cmdBadges(i);
			return say('Unknown command.');
		}
		case 3: return onComponent(i);
		case 4: return i.data?.name === 'tame' ? autocompleteTame(i) : { type: 8, data: { choices: [] } };
		case 5: return onModal(i);
		default: return say('Unsupported interaction.');
	}
}
