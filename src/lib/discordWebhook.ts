import { db } from '$lib/db';
import { isValidDiscordWebhookUrl } from '$lib/discordTribeWebhook';
import { computeBadges, type Stats, type CreatureBadges } from '$lib/badges';
import { stripLinks } from '$lib/noLinks';
import { discordFetch } from '$lib/discordFetch';
import { formatCreatureForDiscord } from '$lib/discordShare';

/**
 * Personal Discord webhook — posts to the channel a survivor pasted into
 * Settings → Integrations (settings.integrations.discordWebhook).
 *
 * Per-event opt-outs live at settings.integrations.discordEvents =
 * { tribeAnnounce?, warRoom?, badge?, trade? }; each defaults ON when a webhook is set.
 *
 * Only real Discord webhook URLs are ever called (never an arbitrary https URL —
 * the server would otherwise fetch whatever address a user typed). Failures are
 * swallowed: Discord being down must never fail the in-app action, and callers
 * should not await these.
 */
export type PersonalEvent = 'tribeAnnounce' | 'warRoom' | 'badge' | 'trade';

type WebhookOpts = { username?: string; avatarUrl?: string };

export async function postToUserDiscord(
	userId: number,
	eventKind: PersonalEvent,
	content: string,
	opts: WebhookOpts = {}
): Promise<boolean> {
	try {
		const user = await db.user.findUnique({ where: { id: userId }, select: { settings: true } });
		const settings = (user?.settings as Record<string, unknown> | null) ?? {};
		const integrations = (settings.integrations as Record<string, unknown> | undefined) ?? {};
		const webhook = typeof integrations.discordWebhook === 'string' ? integrations.discordWebhook.trim() : '';
		if (!isValidDiscordWebhookUrl(webhook)) return false;

		const events = (integrations.discordEvents as Record<string, boolean> | undefined) ?? {};
		if (events[eventKind] === false) return false;

		const body: Record<string, unknown> = {
			content: stripLinks(content).slice(0, 2000),
			username: (opts.username ?? 'TekOS').slice(0, 80),
			// Never let user-supplied names ping @everyone / roles / people.
			allowed_mentions: { parse: [] }
		};
		if (opts.avatarUrl) body.avatar_url = opts.avatarUrl;

		const send = () => discordFetch(webhook, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(body),
			signal: AbortSignal.timeout(8000)
		});
		let res = await send();
		if (res.status === 429) {
			// Discord asked us to wait — retry once if the wait is short.
			const d = (await res.json().catch(() => ({}))) as { retry_after?: number };
			const wait = Number(d.retry_after ?? 0);
			if (wait > 0 && wait <= 10) {
				await new Promise(r => setTimeout(r, wait * 1000 + 250));
				res = await send();
			}
		}
		if (!res.ok) console.error(`[discord webhook] ${eventKind} post failed: ${res.status}`);
		return res.ok;
	} catch {
		return false;
	}
}

/** Strip Discord markdown so names can't break formatting. */
export function plain(s: unknown, max = 60): string {
	return String(s ?? '').replace(/[*_~`|>\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
}

const BOSS_LABEL = { gamma: 'Gamma Ready', beta: 'Beta Ready', alpha: 'Alpha Ready', titan: 'Titan Ready' } as const;
const BLOOD_LABEL = { bronze: 'Bronze Bloodline', silver: 'Silver Bloodline', gold: 'Gold Bloodline', diamond: 'Diamond Bloodline' } as const;
const UNDERDOG_LABEL = { champion: 'Underdog Champion', hero: 'Underdog Hero', legend: 'Underdog Legend', titan: 'Underdog Titan' } as const;
const BOSS_ORDER = ['gamma', 'beta', 'alpha', 'titan'];
const BLOOD_ORDER = ['bronze', 'silver', 'gold', 'diamond'];
const UNDERDOG_ORDER = ['champion', 'hero', 'legend', 'titan'];

function badgesOf(d: Record<string, unknown> | null | undefined): CreatureBadges | null {
	if (!d) return null;
	return computeBadges(d.baseStats as Stats, d.mutations as Stats, String(d.species ?? ''), d.domestic as Stats);
}

function climbed(order: string[], before: string | null | undefined, after: string | null | undefined): boolean {
	if (!after) return false;
	return order.indexOf(after) > (before ? order.indexOf(before) : -1);
}

/** Names of badge tiers this save newly reached (higher tier than before). */
export function newBadgeTiers(before: Record<string, unknown> | null, after: Record<string, unknown>): string[] {
	const b = badgesOf(before);
	const a = badgesOf(after);
	if (!a) return [];
	const out: string[] = [];
	if (climbed(BOSS_ORDER, b?.bossReady, a.bossReady) && a.bossReady) out.push(BOSS_LABEL[a.bossReady]);
	if (climbed(BLOOD_ORDER, b?.bloodline, a.bloodline) && a.bloodline) out.push(BLOOD_LABEL[a.bloodline]);
	if (climbed(UNDERDOG_ORDER, b?.underdog as string | null, a.underdog as string | null) && a.underdog) {
		const label = (UNDERDOG_LABEL as Record<string, string>)[a.underdog as string];
		if (label) out.push(label);
	}
	return out;
}

/** Stat card for a tame, same as the Share button. Posts never carry links (Casper, 2026-12-29). */
export function creatureCard(d: Record<string, unknown>): string {
	return formatCreatureForDiscord({
		name: plain(d.name), species: plain(d.species), gender: String(d.gender ?? ''), level: Number(d.level) || undefined,
		baseStats: (d.baseStats ?? {}) as Stats, mutations: (d.mutations ?? {}) as Stats, domestic: d.domestic as Stats,
		availableForBreeding: d.availableForBreeding === true, availableForTrade: d.availableForTrade === true
	});
}

/** Fire-and-forget: post to the owner's channel if a creature save earned a new tier. */
export function announceBadgeGains(
	userId: number,
	before: Record<string, unknown> | null,
	after: Record<string, unknown>
): void {
	const gains = newBadgeTiers(before, after);
	if (!gains.length) return;
	const who = after.name ? `"${plain(after.name)}" (${plain(after.species)})` : plain(after.species);
	postToUserDiscord(
		userId,
		'badge',
		`🏅 ${who} just hit **${gains.join('** and **')}** on TekOS\n${creatureCard(after)}`
	).catch(() => {});
}
