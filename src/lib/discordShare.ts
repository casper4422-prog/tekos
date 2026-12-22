import { getStat, computeBadges, type Stats } from '$lib/badges';

export type ShareableCreature = {
	name: string;
	species: string;
	gender: string;
	baseStats: Stats;
	mutations: Stats;
	domestic?: Stats;
	level?: number;
	availableForBreeding?: boolean;
	availableForTrade?: boolean;
};

// Six core stats render as a 3×2 grid for every species. Crafting renders
// on a 4th line below the grid ONLY for species where the stat mechanically
// matters — currently just Gacha (its Crafting Skill drives resource output
// quality). Speed isn't shown because it doesn't level on tames in ASA.
const CORE_STATS = ['HP', 'STA', 'OXY', 'FOOD', 'WGT', 'MEL'] as const;
const STAT_EMOJI: Record<string, string> = {
	HP:   '❤️',
	STA:  '⚡',
	OXY:  '💧',
	FOOD: '🍖',
	WGT:  '⚖️',
	MEL:  '⚔️',
	CRA:  '🔨'
};

const CRAFTING_SPECIES = new Set(['gacha']);

function genderGlyph(g: string): string {
	const l = (g || '').toLowerCase();
	if (l === 'male') return '♂';
	if (l === 'female') return '♀';
	return '';
}

/**
 * Format a creature into a Discord-pasteable summary:
 *
 *   🦕 **REX** — "Big Daddy" ♂
 *   ━━━━━━━━━━━━━━━━━━━
 *   ❤️ HP 52 (+10) · ⚡ STA 38
 *   💧 OXY 30 · 🍖 FOOD 44 (+8)
 *   ⚖️ WGT 41 · ⚔️ MEL 48 (+22)
 *   ━━━━━━━━━━━━━━━━━━━
 *   🩸 Gold Bloodline · 🛡️ Boss Ready: Alpha
 *   ✅ Available for Breeding | Trade
 *   -# Stats: wild (+mutation levels) · via TekOS
 *
 * No URL anywhere — many Discord servers block links, so this has to stand alone.
 * Each stat shows the base value, then `(+N)` only when mutation levels > 0
 * — so clean stats stay clean and mutated lines pop. Species name bolded
 * via Discord markdown for header emphasis.
 *
 * Crafting (🔨 CRA) renders on its own line under the grid for Gacha only.
 * Availability line omitted when neither flag is set.
 */
function fmtStat(emoji: string, label: string, base: number, mut: number): string {
	return mut > 0
		? `${emoji} ${label} ${base} (+${mut})`
		: `${emoji} ${label} ${base}`;
}

export function formatCreatureForDiscord(c: ShareableCreature): string {
	const species = (c.species || 'CREATURE').toUpperCase();
	const name = c.name || 'Unnamed';
	const glyph = genderGlyph(c.gender);
	const lvl = Number(c.level) > 0 ? ` · Lvl ${Number(c.level)}` : '';
	const header = `🦕 **${species}** — "${name}"${glyph ? ' ' + glyph : ''}${lvl}`;

	// 3 rows × 2 cols over the 6 core stats. Base and mutations broken out.
	const statRows: string[] = [];
	for (let i = 0; i < CORE_STATS.length; i += 2) {
		const left  = CORE_STATS[i];
		const right = CORE_STATS[i + 1];
		const lBase = getStat(c.baseStats, left);
		const lMut  = getStat(c.mutations, left);
		const rBase = getStat(c.baseStats, right);
		const rMut  = getStat(c.mutations, right);
		statRows.push(
			`${fmtStat(STAT_EMOJI[left], left, lBase, lMut)} · ${fmtStat(STAT_EMOJI[right], right, rBase, rMut)}`
		);
	}

	// Crafting tag on its own row when the species cares about it.
	if (CRAFTING_SPECIES.has((c.species || '').toLowerCase())) {
		const craftBase = getStat(c.baseStats, 'CRA');
		const craftMut  = getStat(c.mutations, 'CRA');
		statRows.push(fmtStat(STAT_EMOJI.CRA, 'CRA', craftBase, craftMut));
	}

	const availability: string[] = [];
	if (c.availableForBreeding) availability.push('Breeding');
	if (c.availableForTrade) availability.push('Trade');
	const availLine = availability.length > 0
		? `✅ Available for ${availability.join(' | ')}`
		: '';

	const divider = '━━━━━━━━━━━━━━━━━━━';

	const b = computeBadges(c.baseStats, c.mutations, c.species, c.domestic);
	const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
	const badges: string[] = [];
	if (b.bloodline) badges.push(`🩸 ${cap(b.bloodline)} Bloodline`);
	if (b.bossReady) badges.push(`🛡️ Boss Ready: ${cap(b.bossReady)}`);
	if (b.underdog) badges.push(`🐾 Underdog: ${cap(b.underdog)}`);

	const lines = [header, divider, ...statRows, divider];
	if (badges.length) lines.push(badges.join(' · '));
	if (availLine) lines.push(availLine);
	lines.push('-# Stats: wild (+mutation levels) · via TekOS');

	return lines.join('\n');
}

/** Async clipboard copy of the formatted block. Returns true on success. */
export async function shareCreatureToDiscord(c: ShareableCreature): Promise<boolean> {
	try {
		await navigator.clipboard.writeText(formatCreatureForDiscord(c));
		return true;
	} catch {
		return false;
	}
}

/** Copy the creature's public detail URL to clipboard. */
export async function copyCreatureLink(creatureId: number): Promise<boolean> {
	try {
		await navigator.clipboard.writeText(`${window.location.origin}/specimens/${creatureId}`);
		return true;
	} catch {
		return false;
	}
}
