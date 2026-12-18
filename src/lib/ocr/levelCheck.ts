// Level checksum for the stat panel.
//
// ARK invariant (verified on every ground-truth fixture): a creature's level is
// 1 + the sum of every base, mutation and domestic point shown on the panel.
// Given each cell's OCR candidates, find the combination that satisfies that
// sum with the fewest "edits" (rejecting the reader's top vote, or fixing a
// known misread such as the "/" separator being read as a 7).
//
// Pure module: no DOM, no Tesseract. Shared by the app and scripts/ocr-harness.

export type Triple = [number, number, number];
export type CellCandidate = { t: Triple; votes: number };

export type CheckStatus =
	| 'verified'    // top reads already add up to the level
	| 'corrected'   // a unique low-cost fix made them add up
	| 'mismatch'    // nothing (unambiguous) adds up — ask the player
	| 'unchecked';  // no level read, or a cell missing entirely

export type CheckResult = {
	status: CheckStatus;
	picks: Array<Triple | null>;   // final triple per cell (same order as input)
	changed: number[];             // cell indexes whose value changed
	suspect: number | null;        // weakest cell when status is 'mismatch'
	total: number | null;          // sum of picks
};

// Costs: dropping a phantom "7" (the "/" separator misread) is the known,
// systematic error, so it is cheap. Any other change — a digit swap, a
// dropped/extra digit, or overruling the reader's top vote — is expensive,
// and at most ONE such change is allowed per panel.
const PHANTOM = 1;
const EDIT = 10;
const MAX_AUTO_FIX_COST = EDIT + 9 * PHANTOM;

// Digit look-alikes in the panel font.
const SWAPS: Record<string, string[]> = {
	'0': ['8'], '1': ['7'], '3': ['8'], '5': ['6', '9'], '6': ['5', '8'],
	'7': ['1'], '8': ['0', '3', '6', '9'], '9': ['5', '8']
};

/** The "/" separator read as a 7: it trails the base and leads mut/dom. */
export function phantomFix(v: number, pos: number): number | null {
	const s = String(v);
	if (s.length < 2) return null;
	if (pos === 0 && s.endsWith('7')) return Number(s.slice(0, -1));
	if (pos > 0 && s.startsWith('7')) return Number(s.slice(1));
	return null;
}

/** One-edit variants of a single number (excluding the phantom fix). pos: 0 = base, 1 = mut, 2 = dom. */
export function variants(v: number, pos: number): number[] {
	const s = String(v);
	const out = new Set<string>();
	for (let i = 0; i < s.length; i++) {
		for (const r of SWAPS[s[i]] ?? []) out.add(s.slice(0, i) + r + s.slice(i + 1));
		if (s.length > 1) out.add(s.slice(0, i) + s.slice(i + 1));          // extra digit
		if (s.length < 3) out.add(s.slice(0, i + 1) + s[i] + s.slice(i + 1)); // dropped double digit (55 → 5)
	}
	const max = pos === 0 ? 255 : 999;
	return [...out]
		.filter(x => x.length > 0 && !(x.length > 1 && x.startsWith('0')))
		.map(Number)
		.filter(n => n !== v && n >= 0 && n <= max);
}

type Option = { t: Triple; cost: number; votes: number };

function optionsFor(cands: CellCandidate[]): Option[] {
	const sorted = cands.slice().sort((a, b) => b.votes - a.votes);
	const seen = new Map<string, Option>();
	const add = (o: Option) => {
		const k = o.t.join('|');
		const prev = seen.get(k);
		if (!prev || o.cost < prev.cost || (o.cost === prev.cost && o.votes > prev.votes)) seen.set(k, o);
	};
	sorted.forEach((c, rank) => {
		const base = rank === 0 ? 0 : EDIT;
		// Every combination of phantom fixes across the three positions.
		const forms: Option[] = [];
		for (let mask = 0; mask < 8; mask++) {
			const t = c.t.slice() as Triple;
			let cost = base, ok = true;
			for (let pos = 0; pos < 3; pos++) {
				if (!(mask & (1 << pos))) continue;
				const f = phantomFix(t[pos], pos);
				if (f == null) { ok = false; break; }
				t[pos] = f; cost += PHANTOM;
			}
			if (ok) forms.push({ t, cost, votes: c.votes });
		}
		for (const f of forms) {
			add(f);
			for (let pos = 0; pos < 3; pos++) {
				for (const nv of variants(f.t[pos], pos)) {
					const t = f.t.slice() as Triple;
					t[pos] = nv;
					add({ t, cost: f.cost + EDIT, votes: c.votes });
				}
			}
		}
	});
	return [...seen.values()];
}

const sum3 = (t: Triple) => t[0] + t[1] + t[2];

/**
 * cells: candidate lists per panel cell (every cell that shows points,
 * including Speed). A null/empty entry means the cell could not be read.
 */
export function checkLevel(cells: Array<CellCandidate[] | null>, level: number | undefined | null): CheckResult {
	const top = cells.map(c => (c && c.length ? c.slice().sort((a, b) => b.votes - a.votes)[0].t : null));
	const topTotal = top.every(Boolean) ? top.reduce((a, t) => a + sum3(t!), 0) : null;
	const unchecked: CheckResult = { status: 'unchecked', picks: top, changed: [], suspect: null, total: topTotal };
	if (!level || level < 1 || top.some(t => !t)) return unchecked;

	const target = level - 1;
	if (topTotal === target) return { status: 'verified', picks: top, changed: [], suspect: null, total: topTotal };

	// DP over cells: sum -> best (cost, ways, choice path).
	type State = { cost: number; votes: number; ways: number; path: number[] };
	const opts = cells.map(c => optionsFor(c!));
	let dp = new Map<number, State>([[0, { cost: 0, votes: 0, ways: 1, path: [] }]]);
	for (const list of opts) {
		const next = new Map<number, State>();
		for (const [s, st] of dp) {
			list.forEach((o, i) => {
				const ns = s + sum3(o.t);
				if (ns > target) return;
				const cost = st.cost + o.cost;
				if (cost > MAX_AUTO_FIX_COST) return;
				const cand: State = { cost, votes: st.votes + o.votes, ways: st.ways, path: [...st.path, i] };
				const prev = next.get(ns);
				if (!prev || cost < prev.cost) next.set(ns, cand);
				else if (cost === prev.cost) {
					// Same cost, different combination → ambiguous unless votes decide.
					if (cand.votes > prev.votes) next.set(ns, { ...cand, ways: 1 });
					else if (cand.votes === prev.votes) prev.ways += cand.ways;
				}
			});
		}
		dp = next;
	}

	const hit = dp.get(target);
	if (hit && hit.ways === 1) {
		const chosen = hit.path.map((i, ci) => opts[ci][i]);
		const picks = chosen.map(o => o.t);
		const changed = picks.map((t, i) => (t.join('|') !== top[i]!.join('|') ? i : -1)).filter(i => i >= 0);
		// Phantom-only fixes are the known systematic misread — apply them.
		if (hit.cost < EDIT) return { status: 'corrected', picks, changed, suspect: null, total: target };
		// A real digit change could just as easily mean the LEVEL was misread,
		// so never apply it silently: point the player at that one cell.
		const edited = chosen.findIndex(o => o.cost >= EDIT);
		return { status: 'mismatch', picks: top, changed: [], suspect: edited >= 0 ? edited : null, total: topTotal };
	}

	// No safe fix: point the player at the least-confident cell.
	let suspect: number | null = null, worst = Infinity;
	cells.forEach((c, i) => {
		const total = c!.reduce((a, x) => a + x.votes, 0);
		const share = total ? Math.max(...c!.map(x => x.votes)) / total : 0;
		if (share < worst) { worst = share; suspect = i; }
	});
	return { status: 'mismatch', picks: top, changed: [], suspect, total: topTotal };
}
