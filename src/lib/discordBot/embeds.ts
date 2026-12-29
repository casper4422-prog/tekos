// Discord message building blocks shared by the bot's commands, trade cards and DMs.
import { badgeProgress, computeBadges, type Stats } from '$lib/badges';
import { stripLinks } from '$lib/noLinks';
import { readCounter } from '$lib/mutationCounter';

export const EPHEMERAL = 64;
export const COLORS = { blue: 0x00b4ff, green: 0x10b981, amber: 0xf59e0b, red: 0xef4444, purple: 0x8b5cf6, grey: 0x64748b };

const STATS: Array<[string, string]> = [['Health', 'HP'], ['Stamina', 'STA'], ['Oxygen', 'OXY'], ['Food', 'FOOD'], ['Weight', 'WGT'], ['Melee', 'MEL'], ['Crafting', 'CRA']];
const n = (m: Stats | undefined, k: string) => Math.max(0, Math.trunc(Number((m as Record<string, unknown> | undefined)?.[k] ?? 0)) || 0);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Plain text safe for embeds (no mentions, no markdown links). */
export function clean(v: unknown, max = 80): string {
	return stripLinks(String(v ?? '')).replace(/@/g, '@\u200b').replace(/[`*_~|<>[\]]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
}

/** "HP   52 +4" style table in a code block — lines up on phones too. */
export function statBlock(base: Stats | undefined, mut: Stats | undefined, dom?: Stats): string {
	const rows = STATS.map(([k, s]) => {
		const b = n(base, k), m = n(mut, k), d = n(dom, k);
		if (!b && !m && !d && k === 'Crafting') return null;
		return `${s.padEnd(5)}${String(b).padStart(3)}${m ? ` +${m}`.padEnd(6) : ''.padEnd(6)}${d ? ` dom ${d}` : ''}`.trimEnd();
	}).filter(Boolean);
	return '```\n' + rows.join('\n') + '\n```';
}

export function badgeLine(data: Record<string, unknown>): string {
	const b = computeBadges(data.baseStats as Stats, data.mutations as Stats, String(data.species ?? ''), data.domestic as Stats);
	const parts: string[] = [];
	if (b.bloodline) parts.push(`🩸 ${cap(b.bloodline)} Bloodline`);
	if (b.bossReady) parts.push(`⚔️ Boss Ready: ${cap(b.bossReady)}`);
	if (b.underdog) parts.push(`🐾 Underdog: ${cap(b.underdog)}`);
	return parts.join(' · ');
}

/** The badge this tame is closest to, and what it still needs. */
export function nextBadgeLine(data: Record<string, unknown>): string {
	const next = badgeProgress(data.baseStats as Stats, data.mutations as Stats, String(data.species ?? ''), data.domestic as Stats)
		.filter(p => p.next).sort((a, b) => b.pct - a.pct)[0];
	if (!next) return '';
	return `**${next.next}** (${next.pct}% there)\n${next.needs.map(x => `${x.stat} ${x.have}/${x.need}`).join(' · ')}`;
}

/** Embed for one tame. */
export function tameEmbed(data: Record<string, unknown>, ownerName: string) {
	const g = String(data.gender ?? '');
	const sym = /^m/i.test(g) ? ' ♂' : /^f/i.test(g) ? ' ♀' : '';
	const badges = badgeLine(data);
	const counter = readCounter(data);
	const fields: Array<{ name: string; value: string; inline?: boolean }> = [];
	if (badges) fields.push({ name: 'Badges', value: badges });
	if (counter) fields.push({ name: 'Mutation counter', value: counter.maternal !== undefined ? `${counter.maternal.toLocaleString()} mother · ${counter.paternal?.toLocaleString()} father` : `${counter.total.toLocaleString()} total`, inline: true });
	return {
		title: `${clean(data.name || 'Unnamed')}${sym}`,
		description: `**${clean(data.species, 60)}** · Level ${Number(data.level) || '?'} · owned by ${clean(ownerName, 40)}\n${statBlock(data.baseStats as Stats, data.mutations as Stats, data.domestic as Stats)}`,
		color: COLORS.blue,
		fields,
		footer: { text: 'Stat: wild +mutation levels' }
	};
}

export const linkButton = (label: string, url: string) => ({ type: 2, style: 5, label, url });
export const button = (label: string, custom_id: string, style: 1 | 2 | 3 | 4 = 2, disabled = false) => ({ type: 2, style, label, custom_id, disabled });
export const row = (...components: unknown[]) => ({ type: 1, components });
