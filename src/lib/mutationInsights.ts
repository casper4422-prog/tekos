// Mutation insights for one tame: new mutations vs its parents, and closeness to the cap.
// ASA rules this relies on (Casper + ark.wiki.gg, 2026-12-22):
//  - each mutation adds exactly 2 mutated levels to one stat
//  - a stat's wild + mutated levels are inherited as a PAIR from one parent
//  - mutated levels cap at 255 per stat (wiki advises stopping at 253–254)
// Never assume the 20-counter limit — Casper doesn't believe it applies in ASA.

export type StatMap = Record<string, number | undefined>;
export type Tame = { baseStats?: StatMap; mutations?: StatMap };

export const MUT_STATS = ['Health', 'Stamina', 'Oxygen', 'Food', 'Weight', 'Melee', 'Speed', 'Crafting'] as const;
export const MUT_CAP = 255;
export const MUT_NEAR = 235; // ~10 mutations left

export type NewMutation = { stat: string; levels: number; mutations: number; from: 'father' | 'mother' | 'either' };
export type CapNote = { stat: string; levels: number; left: number; atCap: boolean };

const v = (m: StatMap | undefined, k: string) => Math.max(0, Math.trunc(Number(m?.[k] ?? 0)) || 0);

/**
 * Stats where the baby has more mutated levels than the parent it inherited that stat from.
 * Needs both parents. The parent is picked by matching the wild level (the pair travels
 * together); if that can't decide, the closest lower mutated value is used.
 */
export function newMutations(child: Tame, father?: Tame | null, mother?: Tame | null): NewMutation[] {
	if (!father || !mother) return [];
	const out: NewMutation[] = [];
	for (const s of MUT_STATS) {
		const cm = v(child.mutations, s), cw = v(child.baseStats, s);
		const fm = v(father.mutations, s), mm = v(mother.mutations, s);
		const fw = v(father.baseStats, s), mw = v(mother.baseStats, s);
		const fits = (pm: number) => cm > pm && (cm - pm) % 2 === 0;
		let base: number | null = null, from: NewMutation['from'] = 'either';
		const fWild = cw === fw, mWild = cw === mw;
		if (fWild && !mWild) { base = fm; from = 'father'; }
		else if (mWild && !fWild) { base = mm; from = 'mother'; }
		else {
			// wild levels don't tell us (equal, or the data doesn't match) — closest lower value
			if (cm <= Math.max(fm, mm) && (cm === fm || cm === mm)) continue; // inherited exactly, nothing new
			const cands = [fm, mm].filter(fits);
			if (!cands.length) continue;
			base = Math.max(...cands);
			from = fm === mm ? 'either' : base === fm ? 'father' : 'mother';
		}
		if (base === null || !fits(base)) continue;
		const levels = cm - base;
		out.push({ stat: s, levels, mutations: levels / 2, from });
	}
	return out;
}

/** Stats at or close to the 255 mutated-level cap. */
export function capNotes(t: Tame): CapNote[] {
	const out: CapNote[] = [];
	for (const s of MUT_STATS) {
		const lv = v(t.mutations, s);
		if (lv >= MUT_NEAR) out.push({ stat: s, levels: lv, left: Math.max(0, MUT_CAP - lv), atCap: lv >= MUT_CAP - 1 });
	}
	return out;
}
