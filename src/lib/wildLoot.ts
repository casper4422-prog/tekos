// What wild creatures and bosses drop, in words. Used by the Dex page and the bot's /tame.
// Data: scripts/audit/wild_gaps_2026_12_30.py (every line has a source).
export type Drops = { harvest?: string[]; always?: string[]; chance?: string[]; note?: string };
/** One table per place (null = everywhere). Row: item, then what you get on Gamma, Beta and Alpha ('' = nothing). */
export type BossLoot = Array<{ place: string | null; rows: string[][] }>;
/** Tek engrams that are NEW at each difficulty. `Any` = the fight has no difficulties. */
export type TekUnlocks = Array<{ place: string | null; new: Partial<Record<'Gamma' | 'Beta' | 'Alpha' | 'Any', string[]>> }>;
/** [place, difficulty, health] */
export type BossHealth = Array<[string | null, string, number]>;

export const TIERS = ['Gamma', 'Beta', 'Alpha'] as const;

export function dropLines(d: Drops | null | undefined): Array<{ label: string; text: string }> {
	if (!d) return [];
	const out: Array<{ label: string; text: string }> = [];
	if (d.always?.length) out.push({ label: 'Every kill', text: d.always.join(' · ') });
	if (d.chance?.length) out.push({ label: 'Sometimes', text: d.chance.join(' · ') });
	if (d.harvest?.length) out.push({ label: 'From the body', text: d.harvest.join(' · ') });
	if (d.note) out.push({ label: '', text: d.note });
	return out;
}

/** "Everywhere: 24 / 68 / 178" style lines for tables that have no room to be tables (Discord). */
export function bossLootLines(loot: BossLoot | null | undefined): string[] {
	return (loot ?? []).flatMap((l) => [
		...(l.place ? [`**${l.place}**`] : []),
		...l.rows.map(([item, ...n]) => (n.every((x) => x === n[0]) ? (n[0] === '1' ? item : `${item} ×${n[0]}`) : `${item}: ${n.map((x) => x || 'none').join(' / ')}`))
	]);
}

export function healthLines(h: BossHealth | null | undefined): Array<{ place: string | null; text: string }> {
	const by = new Map<string | null, number[]>();
	for (const [place, , hp] of h ?? []) by.set(place, [...(by.get(place) ?? []), hp]);
	return [...by].map(([place, n]) => ({ place, text: (new Set(n).size === 1 ? [n[0]] : n).map((x) => x.toLocaleString('en-US')).join(' / ') }));
}
