// How a creature's baby is raised, in words. Used by the Dex page and the bot's /tame.
export type Raising = {
	breedable: boolean; method?: 'egg' | 'gestation' | null; foods?: string[] | null;
	note?: string | null; eggTempC?: [number, number] | null;
};

const f = (c: number) => Math.round(c * 1.8 + 32);

/** Main line: what the baby eats. */
export function babyFood(r: Raising): string {
	if (r.foods?.length) return r.foods.join(' or ');
	return r.breedable ? "Baby food isn't confirmed yet" : "Can't be bred";
}

/** Second line: egg temperature or live birth. */
export function birthLine(r: Raising): string {
	const t = r.eggTempC;
	if (t) return t[1] - t[0] >= 100 ? 'Egg · hatches at almost any temperature' : `Egg · keep it at ${t[0]}–${t[1]}°C (${f(t[0])}–${f(t[1])}°F)`;
	if (r.method === 'egg') return "Egg · temperature isn't known yet";
	return r.method === 'gestation' ? 'Live birth, no egg' : '';
}

/** Color regions with their numbers, or just the numbers when nobody has named them. */
export function colorLine(names: unknown, used: unknown): string {
	const n = Array.isArray(names) ? names.map((x, i) => (x ? `${i} ${x}` : '')).filter(Boolean) : [];
	if (n.length) return n.join(' · ');
	return Array.isArray(used) && used.length ? `Regions ${used.join(', ')} (names not known yet)` : '';
}
