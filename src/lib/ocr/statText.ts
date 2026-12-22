// Stat reader, part 2: OCR text lines → creature stats.
//
// Part 1 (the OCR engine) turns a photo/screenshot into text lines in reading
// order. This module is pure (no DOM, no OCR engine) so it is unit-tested against
// saved engine output in scripts/ocr-fixtures/.
//
// Layouts it understands:
//  - 'egg'      Egg tooltip. Grid of "52(4)" = 52 wild points + 4 mutation levels,
//               rows HP|STA, WGT|MEL, OXY|FOOD, SPD|(footprint). Title ends "(310)" = level.
//  - 'twoCol'   Binocular / inspect panel, "51/0/0" = base/mut/dom,
//               rows HP|WGT, STA|MEL, OXY|SPD, FOOD|CRA. "Level: 304" / "304 LvL".
//  - 'vertical' Older one-column panel, "752.5/752.5 (52|0|0)" per stat,
//               rows HP, STA, FOOD, WGT, OXY, MEL. "Alap - Lvl 287".
//
// Repairs use two ARK invariants:
//  - level = 1 + every base + mut + dom point shown (Speed included, Torpor not)
//  - mutation levels are always even (each mutation adds 2)
// The "/" and "|" separators are the usual OCR casualties ("/" → 7 or 1, "|" → 1 or 0,
// or simply dropped), so a separator-repair is cheap and digit changes are never made.

export type StatName = 'Health' | 'Stamina' | 'Oxygen' | 'Food' | 'Weight' | 'Melee' | 'Speed' | 'Crafting';
export type Triple = [number, number, number];
export type Layout = 'egg' | 'twoCol' | 'vertical';

export type ReadResult = {
	layout: Layout | null;
	level: number | null;
	speciesHint: string | null;   // e.g. "Gargantar" from an egg's parent line
	title: string | null;         // first text line — a custom name or the species
	gender: 'Male' | 'Female' | null;
	stats: Partial<Record<StatName, Triple>>;
	check: 'verified' | 'repaired' | 'mismatch' | 'unchecked';
	flagged: StatName[];          // stats the player should look at
	notes: string[];
};

export type Line = { text: string };

const LAYOUT_ROWS: Record<Layout, StatName[]> = {
	egg: ['Health', 'Stamina', 'Weight', 'Melee', 'Oxygen', 'Food', 'Speed'],
	twoCol: ['Health', 'Weight', 'Stamina', 'Melee', 'Oxygen', 'Speed', 'Food', 'Crafting'],
	vertical: ['Health', 'Stamina', 'Food', 'Weight', 'Oxygen', 'Melee']
};

// ── text clean-up ───────────────────────────────────────────────────────────
function norm(s: string): string {
	return s
		.replace(/[（［\[{]/g, '(').replace(/[）］\]}]/g, ')')
		.replace(/[｜¦]/g, '|')
		.replace(/\s*\/\s*/g, '/')
		.replace(/\s*\|\s*/g, '|')
		.replace(/(\d)\s+\((?=\d)/g, '$1(')   // "51 (16)" → "51(16)"
		.trim();
}
// Letters the engine uses for digits inside number groups
const digitize = (s: string) => s.replace(/[Oo]/g, '0').replace(/[Il]/g, '1');

// ── candidates for one cell ─────────────────────────────────────────────────
type Cand = { t: Triple; cost: number };
const MAX_BASE = 255, MAX_MUT = 255, MAX_DOM = 999;

/**
 * Every way to read a run like "4770/0" or "461010" as exactly `parts` numbers.
 * '/' '|' '(' ')' are real separators (free). A '7', '1' or '0' may be a
 * misread separator (cost 1). A separator may be missing between two digits (cost 2).
 */
function splits(raw: string, parts: 2 | 3): Cand[] {
	const s = digitize(raw).replace(/[^0-9/|()]/g, '');
	const chars = [...s];
	if (!chars.length || chars.length > 14) return [];
	const out: Cand[] = [];
	const seen = new Set<string>();
	const walk = (i: number, groups: string[], cur: string, cost: number) => {
		if (cost > 6 || groups.length > parts) return;
		if (i === chars.length) {
			const g = cur ? [...groups, cur] : groups;
			if (g.length !== parts) return;
			const nums = g.map(Number);
			if (g.some(x => x.length > 3 || (x.length > 1 && x[0] === '0'))) return;
			if (nums[0] > MAX_BASE || nums[1] > MAX_MUT || (parts === 3 && nums[2] > MAX_DOM)) return;
			const t: Triple = [nums[0], nums[1], parts === 3 ? nums[2] : 0];
			const k = t.join('|');
			if (!seen.has(k)) { seen.add(k); out.push({ t, cost }); }
			else { const e = out.find(c => c.t.join('|') === k)!; e.cost = Math.min(e.cost, cost); }
			return;
		}
		const c = chars[i];
		if (c === '/' || c === '|' || c === '(' || c === ')') {
			if (cur) walk(i + 1, [...groups, cur], '', cost);
			else walk(i + 1, groups, '', cost + (groups.length ? 1 : 0)); // doubled separator
			return;
		}
		// keep as digit
		walk(i + 1, groups, cur + c, cost);
		// a separator mis-read as 7 / 1 / 0
		if ((c === '7' || c === '1' || c === '0') && cur) walk(i + 1, [...groups, cur], '', cost + 1);
		// a separator dropped before this digit
		if (cur) walk(i + 1, [...groups, cur], c, cost + 2);
	};
	walk(0, [], '', 0);
	return out.sort((a, b) => a.cost - b.cost).slice(0, 40);
}

function eggCell(tok: string): Cand[] {
	const m = digitize(tok).match(/^(\d{1,3})(?:\((\d{1,3})\)?)?$/);
	if (m) {
		const base: Cand = { t: [+m[1], m[2] ? +m[2] : 0, 0], cost: 0 };
		return [base];
	}
	return splits(tok, 2);
}

// ── layout + field detection ────────────────────────────────────────────────
function findLevel(lines: string[], layout: Layout | null): number | null {
	if (layout === 'egg') {
		for (const l of lines) {
			// title "CS Male Gargantar (310)" — not the parents' "Lvl 280" lines
			if (/lvl/i.test(l)) continue;
			// must be the title line: has a name (letters), not just stat cells like "52(18) 42(18)"
			if (!/[a-z]{3,}/i.test(l)) continue;
			const m = l.match(/(?:female|male).*\((\d{1,4})\)?\s*$/i) ?? l.match(/[a-z]\s*\((\d{2,4})\)\s*$/i);
			if (m) return +m[1];
		}
		return null;
	}
	for (const l of lines) {
		const m = l.match(/level\s*:?\s*(\d{1,4})/i) ?? l.match(/(\d{1,4})\s*lvl\b/i) ?? l.match(/\blvl\s*:?\s*(\d{1,4})/i);
		if (m) return +m[1];
	}
	return null;
}

function detectLayout(lines: string[]): Layout | null {
	let egg = 0, two = 0, vert = 0;
	for (const l of lines) {
		if (/\d\(\d{1,3}\)?(\s|$)/.test(l) && !/[./]/.test(l)) egg++;
		if (/incubation|spoils|mutations/i.test(l)) egg += 0.5;
		if (/(^|\s)\d{1,3}\/\d{1,3}\/\d{1,3}(\s|$)/.test(l)) two++;
		if (/\d\.\d\/[\d,]+\.\d.*[(|]/.test(l)) vert++;
	}
	const best = Math.max(egg, two, vert);
	if (best < 1.5) return null;
	return best === two ? 'twoCol' : best === egg ? 'egg' : 'vertical';
}

/** The stat-cell tokens of each grid row, in reading order. */
function gridRows(lines: string[], layout: Layout): string[][] {
	const rows: string[][] = [];
	for (const l of lines) {
		if (layout === 'vertical') {
			// "<value>/<max>(<b>|<m>|<d>)" — the bracket is whatever follows the max's decimal
			const m = l.match(/[\d,]+(?:\.\d)?\/[\d,]+\.\d(.*)$/) ?? l.match(/%\s*\(?(\d.*)$/);
			if (m && /\d/.test(m[1]) && /[(|)]|\d{3,}/.test(m[1])) rows.push([m[1].replace(/^\(/, '')]);
			continue;
		}
		let toks = l.split(/\s+/).filter(Boolean);
		if (/[%:a-z]/i.test(l.replace(/[Oo]/g, '0')) && layout === 'twoCol') continue;
		if (layout === 'twoCol') {
			if (/k\b|\./i.test(l)) continue;
			toks = toks.filter(t => t.includes('/'));
			if (toks.length === 2 || (toks.length === 1 && rows.length && toks[0].split('/').length >= 3)) rows.push(toks);
		} else {
			if (/[.%:/a-z]/i.test(l)) continue;
			const cells = toks.filter(t => /^\d{1,3}(\(\d{0,3}\)?)?$/.test(digitize(t)));
			if (cells.length === 2 && cells.length === toks.length && cells.some(c => c.includes('('))) rows.push(cells);
			else if (rows.length && cells.length === 2 && cells.length === toks.length) rows.push(cells); // "48 45(2)"
		}
	}
	return rows;
}

// ── checksum solver ─────────────────────────────────────────────────────────
/** Pick one candidate per cell: cheapest total that adds up to level − 1 (prefer even mutation levels). */
function solve(cells: Cand[][], target: number | null): { picks: Cand[]; ok: boolean } {
	const evenPenalty = (c: Cand) => (c.t[1] % 2 ? 3 : 0);
	const score = (c: Cand) => c.cost + evenPenalty(c);
	const top = cells.map(cs => cs.slice().sort((a, b) => score(a) - score(b))[0]);
	if (target === null) return { picks: top, ok: false };
	// DP over running sum → (cost, choice path)
	let dp = new Map<number, { cost: number; path: number[] }>([[0, { cost: 0, path: [] }]]);
	for (const cs of cells) {
		const next = new Map<number, { cost: number; path: number[] }>();
		for (const [sum, st] of dp) cs.forEach((c, j) => {
			const s = sum + c.t[0] + c.t[1] + c.t[2];
			if (s > target) return;
			const cost = st.cost + score(c);
			const cur = next.get(s);
			if (!cur || cost < cur.cost) next.set(s, { cost, path: [...st.path, j] });
		});
		dp = next;
	}
	const hit = dp.get(target);
	if (!hit || hit.cost > 8) return { picks: top, ok: false };
	return { picks: hit.path.map((j, i) => cells[i][j]), ok: true };
}

// ── main entry ──────────────────────────────────────────────────────────────
export function readStatText(input: Line[] | string[]): ReadResult {
	const lines = input.map(l => norm(typeof l === 'string' ? l : l.text)).filter(Boolean);
	const layout = detectLayout(lines);
	const res: ReadResult = { layout, level: null, speciesHint: null, title: lines[0] ?? null, gender: null, stats: {}, check: 'unchecked', flagged: [], notes: [] };
	if (!layout) { res.notes.push("Couldn't find a stat panel or egg tooltip in this picture."); return res; }

	res.level = findLevel(lines, layout);
	// "MaleGargantar" happens (no space) — so no word boundary after it; check female first
	const g = lines.join(' ').match(/(female|male)/i);
	if (g) res.gender = g[1].toLowerCase() === 'male' ? 'Male' : 'Female';
	if (layout === 'egg') {
		for (const l of lines) {
			const sp = l.match(/lvl\s*\d+\s*\(([A-Za-z][A-Za-z' -]*?)(?:\)|\s+[A-Za-z-]+\s*-?\s*lvl|$)/i);
			if (sp) { res.speciesHint = sp[1].trim(); break; }
		}
		const t = lines.find(l => /(female|male)/i.test(l) && !/lvl/i.test(l));
		res.title = t ? t.replace(/\s*\(\d+\)?\s*$/, '').trim() : null;
	}

	const names = LAYOUT_ROWS[layout];
	const rows = gridRows(lines, layout);
	const tokens = rows.flat().slice(0, names.length);
	const cells = tokens.map(t => layout === 'egg' ? eggCell(t) : splits(t, 3));
	const known = cells.map((c, i) => (c.length ? i : -1)).filter(i => i >= 0);
	if (!known.length) { res.notes.push('Found the panel but could not read any stats.'); return res; }

	const target = res.level !== null ? res.level - 1 : null;
	const { picks, ok } = solve(known.map(i => cells[i]), target);
	known.forEach((i, k) => { res.stats[names[i]] = picks[k].t; });

	if (ok) res.check = picks.some(p => p.cost > 0) ? 'repaired' : 'verified';
	else if (target !== null) {
		res.check = 'mismatch';
		// the cells most likely wrong: any that needed a repair, else everything with an odd mutation level
		known.forEach((i, k) => { if (picks[k].cost > 0 || picks[k].t[1] % 2) res.flagged.push(names[i]); });
		res.notes.push(`Stats add up to level ${1 + picks.reduce((a, p) => a + p.t[0] + p.t[1] + p.t[2], 0)}, but the picture says ${res.level}. Check the highlighted stats.`);
	} else {
		known.forEach((i, k) => { if (picks[k].cost > 0 || picks[k].t[1] % 2) res.flagged.push(names[i]); });
		res.notes.push("Couldn't read the level, so the stats weren't double-checked.");
	}
	if (tokens.length < names.length - 2) res.notes.push(`Only found ${tokens.length} of ${names.length} stats.`);
	return res;
}
