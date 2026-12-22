// Breeding planner — rank male × female pairs for getting the best stats into one baby.
// ASA rules (ark.wiki.gg + Casper, 2026-12-22):
//  - each stat is inherited as a PAIR (wild + mutated levels) from one parent
//  - 55% the parent with the better stat, 45% the other (Robust/Frail traits shift this — not modelled)
//  - "better" = more points in that stat (wild + mutated)

export const PLAN_STATS = ['Health', 'Stamina', 'Oxygen', 'Food', 'Weight', 'Melee', 'Crafting'] as const;
export type PlanStat = (typeof PLAN_STATS)[number];
export const HIGHER_CHANCE = 0.55;

export type PlanTame = {
	id: number;
	name: string;
	gender: string;
	baseStats: Record<string, number | undefined>;
	mutations: Record<string, number | undefined>;
};

export type StatPick = {
	stat: PlanStat;
	wild: number;
	mut: number;
	from: 'father' | 'mother' | 'both';
	chance: number; // chance the baby gets this best pair
};

export type PairPlan = {
	father: PlanTame;
	mother: PlanTame;
	picks: StatPick[];   // best pair per chosen stat
	chance: number;      // all chosen stats at their best at once
	points: number;      // total wild+mut points of the best baby across chosen stats
	mutLevels: number;   // mutation levels the best baby carries across chosen stats
	level: number;       // best baby's level from ALL stats (1 + every best pair, no dom levels)
};

const n = (m: Record<string, number | undefined>, k: string) => Math.max(0, Math.trunc(Number(m?.[k] ?? 0)) || 0);

export function planPair(father: PlanTame, mother: PlanTame, stats: readonly PlanStat[]): PairPlan {
	const picks: StatPick[] = [];
	let chance = 1, points = 0, mutLevels = 0, level = 1;
	for (const s of PLAN_STATS) {
		const fw = n(father.baseStats, s), fm = n(father.mutations, s);
		const mw = n(mother.baseStats, s), mm = n(mother.mutations, s);
		const ft = fw + fm, mt = mw + mm;
		let pick: StatPick;
		if (ft === mt && fm === mm) pick = { stat: s, wild: fw, mut: fm, from: 'both', chance: 1 };
		else if (ft >= mt) pick = { stat: s, wild: fw, mut: fm, from: 'father', chance: ft === mt ? 0.5 : HIGHER_CHANCE };
		else pick = { stat: s, wild: mw, mut: mm, from: 'mother', chance: HIGHER_CHANCE };
		level += pick.wild + pick.mut;
		if (stats.includes(s)) {
			picks.push(pick);
			chance *= pick.chance;
			points += pick.wild + pick.mut;
			mutLevels += pick.mut;
		}
	}
	return { father, mother, picks, chance, points, mutLevels, level };
}

/** Every male × female pair, best first: most points in the chosen stats, then best odds. */
export function rankPairs(tames: PlanTame[], stats: readonly PlanStat[], limit = 10): PairPlan[] {
	const males = tames.filter(t => /^m/i.test(t.gender)).slice(0, 400);
	const females = tames.filter(t => /^f/i.test(t.gender)).slice(0, 400);
	const out: PairPlan[] = [];
	for (const f of males) for (const m of females) out.push(planPair(f, m, stats));
	out.sort((a, b) => b.points - a.points || b.chance - a.chance || b.mutLevels - a.mutLevels);
	return out.slice(0, limit);
}

/** Expected number of eggs to get the best baby once (1 / chance). */
export const eggsFor = (chance: number) => (chance > 0 ? Math.ceil(1 / chance) : Infinity);
