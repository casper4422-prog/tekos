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
export type Layout = 'egg' | 'twoCol' | 'vertical' | 'cryo';

export type Counter = { maternal: number; paternal: number };

export type ReadResult = {
	layout: Layout | null;
	level: number | null;
	speciesHint: string | null;   // e.g. "Gargantar" from an egg's parent line
	title: string | null;         // first text line — a custom name or the species
	titles?: string[];            // the title as read by each look (engine.ts)
	gender: 'Male' | 'Female' | null;
	counter?: Counter | null;     // lineage mutation counter (cryopod tooltip)
	stats: Partial<Record<StatName, Triple>>;
	check: 'verified' | 'repaired' | 'mismatch' | 'unchecked';
	flagged: StatName[];          // stats the player should look at
	notes: string[];
};

export type Line = { text: string; box?: number[][] };

/** Mutations add 2 levels each, so an odd count is a misread — except at the 255 cap. */
const oddMut = (t: Triple) => t[1] % 2 === 1 && t[1] !== MAX_MUT;
const MAIN: StatName[] = ['Health', 'Stamina', 'Oxygen', 'Food', 'Weight', 'Melee'];
const LAYOUT_ROWS: Record<Layout, StatName[]> = {
	egg: ['Health', 'Stamina', 'Weight', 'Melee', 'Oxygen', 'Food', 'Speed'],
	// Cryopod tooltip, "89013.7 / 89013.7 (57|255|0)" — same order as the egg
	cryo: ['Health', 'Stamina', 'Weight', 'Melee', 'Oxygen', 'Food', 'Speed'],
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
const digitize = (s: string) => s.replace(/[Oo]/g, '0').replace(/[Il]/g, '1').replace(/S(?=\d)/g, '5');

// ── candidates for one cell ─────────────────────────────────────────────────
type Cand = { t: Triple; cost: number };
const MAX_BASE = 255, MAX_MUT = 255, MAX_DOM = 999;

/**
 * Every way to read a run like "4770/0" or "461010" as exactly `parts` numbers.
 * '/' '|' '(' ')' are real separators (free). A '7', '1' or '0' may be a
 * misread separator (cost 1). A separator may be missing between two digits (cost 2).
 */
function splits(raw: string, parts: 2 | 3): Cand[] {
	const s = digitize(raw).replace(/[^0-9/|()Ba]/g, '');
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
		// "34" on a monitor photo comes back as "B4" or "a4"
		if (c === 'B' || c === 'a') {
			walk(i + 1, groups, cur + '3', cost + 1);
			if (c === 'B') walk(i + 1, groups, cur + '8', cost + 2);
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
		const m = l.match(/\bleve\w\s*:?\s*(\d{1,4})/i) ?? l.match(/(\d{1,4})\s*lvl\b/i) ?? l.match(/(?:\b|-)l[uv][l1i]?[.\s:]*(\d{1,4})/i); // "Lvl" also comes back as "Lul" or "Lv."
		if (m) return +m[1];
	}
	return null;
}

/**
 * The "38|0|0" part of a one-column row such as "744.1/6,020.1(38|0|0)" or "334.0%(34|0|0)".
 * Phone photos of a monitor lose the decimal points and the last bracket ("1355.0/B2002(34|010"),
 * so only the slash or percent sign and the opening bracket are needed.
 */
function verticalCell(l: string): string | null {
	const m = l.match(/(?:\/[^(/]*|%\s*)\(([^%]*)$/) ?? l.match(/[\d,]+(?:\.\d)?\/[\d,]+\.\d(.*)$/) ?? l.match(/%\s*\(?(\d.*)$/);
	if (!m) return null;
	const cell = m[1].replace(/^\(/, '').replace(/\s/g, '');
	return /[(|)]|\d{3,}/.test(cell) && (digitize(cell).match(/\d/g)?.length ?? 0) >= 3 ? cell : null;
}

/** Bracket groups of a cryopod row: "2360.0 / 2360.0 (491010)" → the "491010" part, with where it starts. */
const podCells = (l: string) => [...l.matchAll(/\(([\dOolIBa|[\]/]{3,})\)?/g)]
	.map(m => ({ tok: m[1].replace(/[[\]]/g, '|').replace(/\|$/, ''), at: m.index + m[0].length / 2 }))
	.filter(c => (digitize(c.tok).match(/\d/g)?.length ?? 0) >= 3);
const POD_WORDS = /cryo(pod|fridge)|deploy|\(mat\b|\d\s*mutations/i;

/**
 * "0 Mutations (Mat.) 256 Mutations" → both sides of the lineage counter. The right-hand label is
 * cut off on the tooltip, so an unlabelled number is only taken as the father's next to a labelled mother's.
 * Both or nothing: a missing side would be saved as 0.
 */
function podCounter(lines: string[]): Counter | null {
	const found = lines.flatMap(l => [...l.matchAll(/(?<![\dA-Za-z.,])([\dOoDQ][\dOoDQ,.]*)\s*mutations?\s*(?:\(?\s*(mat|pat))?/gi)])
		.map(m => ({ n: Number(m[1].replace(/[OoDQ]/g, '0').replace(/[,.]/g, '')), side: m[2]?.toLowerCase() }));
	const mat = found.filter(f => f.side === 'mat'), pat = found.filter(f => f.side === 'pat'), bare = found.filter(f => !f.side);
	if (found.length !== 2 || mat.length !== 1 || pat.length + bare.length !== 1) return null;
	return { maternal: mat[0].n, paternal: (pat[0] ?? bare[0]).n };
}

/** Nothing on the tooltip double-checks the counter, so it needs more than half of the looks that saw one. */
export function agreeCounter(seen: Array<Counter | null | undefined>): Counter | null {
	const all = seen.filter((c): c is Counter => !!c);
	return all.find(c => all.filter(d => d.maternal === c.maternal && d.paternal === c.paternal).length > all.length / 2) ?? null;
}

function detectLayout(lines: string[]): Layout | null {
	const pods = lines.map(l => podCells(l).length);
	if (pods.reduce((a, n) => a + n, 0) >= 3 && (pods.some(n => n > 1) || lines.some(l => POD_WORDS.test(l)))) return 'cryo';
	let egg = 0, two = 0, vert = 0;
	for (const l of lines) {
		if (/\d\(\d{1,3}\)?(\s|$)/.test(l) && !/[./]/.test(l)) egg++;
		if (/incubation|spoils|mutations/i.test(l)) egg += 0.5;
		if (/(^|\s)\d{1,3}\/\d{1,3}\/\d{1,3}(\s|$)/.test(l)) two++;
		if (verticalCell(l)) vert++;
	}
	const best = Math.max(egg, two, vert);
	if (best < 1.5) return null;
	return best === two ? 'twoCol' : best === egg ? 'egg' : 'vertical';
}

/** The stat-cell tokens of each grid row, in reading order. */
function gridRows(lines: string[], layout: Layout): string[][] {
	const rows: string[][] = [];
	for (const l of lines) {
		if (layout === 'cryo') { const c = podCells(l).map(p => p.tok); if (c.length) rows.push(c); continue; }
		if (layout === 'vertical') {
			const cell = verticalCell(l);
			if (cell) rows.push([cell]);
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

// ── cells by position ───────────────────────────────────────────────────────
type Cell = { tok: string; partial: boolean; x: number; y: number; h: number; odd: boolean };

/** Every token that looks like a stat cell, with its position after straightening the picture. */
function placedCells(lines: Line[], layout: Layout): Cell[] {
	const quads = lines.filter(l => l.box?.length === 4).map(l => {
		const [a, b, c, d] = l.box!;
		const left = [(a[0] + d[0]) / 2, (a[1] + d[1]) / 2], right = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2];
		const w = Math.hypot(right[0] - left[0], right[1] - left[1]);
		return { text: norm(l.text), left, right, w, h: Math.hypot(d[0] - a[0], d[1] - a[1]), angle: Math.atan2(right[1] - left[1], right[0] - left[0]) };
	});
	const angles = quads.filter(q => q.w > q.h * 3).map(q => q.angle).sort((a, b) => a - b);
	const tilt = angles.length ? angles[angles.length >> 1] : 0;
	const cos = Math.cos(-tilt), sin = Math.sin(-tilt);
	const heights = quads.map(q => q.h).sort((a, b) => a - b);
	const h = heights[heights.length >> 1] ?? 1;
	const out: Cell[] = [];
	for (const q of quads) {
		if (layout === 'cryo') {
			for (const c of podCells(q.text)) {
				const f = c.at / q.text.length;
				const x = q.left[0] + (q.right[0] - q.left[0]) * f, y = q.left[1] + (q.right[1] - q.left[1]) * f;
				out.push({ tok: c.tok, partial: false, x: x * cos - y * sin, y: x * sin + y * cos, h, odd: false });
			}
			continue;
		}
		if (/[%:]|\d\.\d|\dk\b/i.test(q.text)) continue;
		for (const m of q.text.matchAll(/\S+/g)) {
			const tok = layout === 'vertical' ? m[0] : digitize(m[0]);
			const fits = layout === 'egg' ? /^\d{1,3}(\(\d{0,3}\)?)?$/.test(tok) : /^\d[\d/|]*\/[\d/|]*\d$/.test(tok);
			// half-read cells ("/2/0") can't be used, but they still show that a row is there
			const partial = layout === 'twoCol' && !fits && (tok.match(/\//g)?.length ?? 0) === 2;
			if (!fits && !partial) continue;
			const f = (m.index + m[0].length / 2) / q.text.length;
			const x = q.left[0] + (q.right[0] - q.left[0]) * f, y = q.left[1] + (q.right[1] - q.left[1]) * f;
			// a box at its own angle has swallowed something beside the text, so its height can't be trusted
			out.push({ tok, partial, x: x * cos - y * sin, y: x * sin + y * cos, h, odd: Math.abs(q.angle - tilt) > 0.06 && q.w > q.h * 3 });
		}
	}
	return out;
}

/**
 * Put the cells of a two-column grid (egg / binoculars) in their real slots, so a line the
 * engine missed leaves a hole instead of pushing every stat below it up one place.
 * Returns null when there isn't enough position data to tell.
 */
function gridByPosition(lines: Line[], layout: 'egg' | 'twoCol' | 'cryo'): Array<string | null> | null {
	const cells = placedCells(lines, layout);
	const strong = (c: Cell) => layout === 'cryo' || (layout === 'egg' ? c.tok.includes('(') : c.tok.split('/').length >= 3);
	type Row = { y: number; cells: Cell[] };
	const rows: Row[] = [];
	for (const c of cells.filter(c => !c.odd).sort((a, b) => a.y - b.y)) {
		const last = rows[rows.length - 1];
		if (last && c.y - last.y < c.h * 0.6) { last.cells.push(c); last.y = last.cells.reduce((a, k) => a + k.y, 0) / last.cells.length; }
		else rows.push({ y: c.y, cells: [c] });
	}
	const first = rows.findIndex(r => r.cells.some(strong));
	if (first < 0) return null;
	const xs = cells.filter(c => strong(c)).map(c => c.x);
	const lo = Math.min(...xs), hi = Math.max(...xs), mid = (lo + hi) / 2;
	if (hi - lo < cells[0].h * 3) return null; // only one column seen: can't tell left from right
	const grid = rows.slice(first).filter(r => {
		r.cells = r.cells.filter(c => Math.min(Math.abs(c.x - lo), Math.abs(c.x - hi)) < (hi - lo) * 0.3);
		return r.cells.some(strong) || r.cells.length === 2;
	});
	if (grid.length < 2) return null;
	const gaps = grid.slice(1).map((r, i) => r.y - grid[i].y);
	const step = Math.min(...gaps);
	const out: Array<string | null> = Array(8).fill(null);
	const place = (row: number, c: Cell) => { const i = row * 2 + (c.x < mid ? 0 : 1); if (i < 8 && out[i] === null && !c.partial) out[i] = c.tok; };
	let at = 0;
	const used = new Set<number>();
	grid.forEach((r, i) => {
		if (i) at += Math.max(1, Math.round(gaps[i - 1] / step));
		used.add(at);
		r.cells.forEach(c => place(at, c));
	});
	const odd = cells.filter(c => c.odd && strong(c));
	const free = [0, 1, 2, 3].filter(r => !used.has(r));
	if (odd.length && odd.length <= 2 && free.length === 1) odd.forEach(c => place(free[0], c));
	return out;
}

/**
 * One-column panel: rows are HP, STA, Torpor (no bracket), FOOD, WGT, OXY, MEL at even spacing.
 * Melee is the only row with a percent sign, so the others are counted up from it.
 */
function columnByPosition(lines: Line[]): Array<string | null> | null {
	const quads = lines.filter(l => l.box?.length === 4).map(l => {
		const [a, b, c, d] = l.box!;
		const w = Math.hypot(b[0] - a[0], b[1] - a[1]), h = Math.hypot(d[0] - a[0], d[1] - a[1]);
		return { text: norm(l.text), x: (a[0] + b[0] + c[0] + d[0]) / 4, y: (a[1] + b[1] + c[1] + d[1]) / 4, w, h, angle: Math.atan2(b[1] - a[1], b[0] - a[0]) };
	});
	const angles = quads.filter(q => q.w > q.h * 3).map(q => q.angle).sort((a, b) => a - b);
	const tilt = angles.length ? angles[angles.length >> 1] : 0;
	const rows = quads.map(q => ({ cell: verticalCell(q.text), pct: q.text.includes('%'), y: q.y * Math.cos(tilt) - q.x * Math.sin(tilt) }))
		.filter(r => r.cell !== null).sort((a, b) => a.y - b.y);
	const last = rows.findIndex(r => r.pct);
	if (last < 1) return null;
	const gaps = rows.slice(1, last + 1).map((r, i) => r.y - rows[i].y);
	const step = Math.min(...gaps);
	if (step <= 0) return null;
	const SLOT = [0, 1, -1, 2, 3, 4, 5]; // panel row → index in LAYOUT_ROWS.vertical (-1 = Torpor)
	const out: Array<string | null> = Array(6).fill(null);
	let row = 6;
	for (let i = last; i >= 0; i--) {
		if (i < last) row -= Math.max(1, Math.round(gaps[i] / step));
		if (row < 0) break;
		if (SLOT[row] < 0) return null; // something sits where Torpor should be: spacing can't be trusted
		out[SLOT[row]] = rows[i].cell;
	}
	return out;
}

// ── where the panel is ──────────────────────────────────────────────────────
export type Area = { x: number; y: number; w: number; h: number };

/**
 * The "35/0/63" stat panel (binoculars / Super Spyglass) inside a bigger picture, so it can be
 * cut out and read again up close. Everything on the panel scales with its row spacing.
 */
export function findPanel(lines: Line[]): Area | null {
	const rows = lines
		.filter(l => l.box?.length === 4 && /(^|\s)\d{1,3}\/\d{1,3}\/\d{1,3}(\s|$)/.test(norm(l.text)))
		.map(l => ({ x: Math.min(l.box![0][0], l.box![3][0]), y: (l.box![0][1] + l.box![3][1]) / 2 }))
		.sort((a, b) => a.y - b.y);
	if (rows.length < 2) return null;
	const gaps = rows.slice(1).map((r, i) => r.y - rows[i].y).filter(g => g > 4).sort((a, b) => a - b);
	if (!gaps.length) return null;
	const step = gaps[gaps.length >> 1];
	const left = Math.min(...rows.map(r => r.x));
	// stat rows sit about 9 row-heights below the name, and the panel is about 11.5 wide
	return { x: left - step * 2.6, y: rows[0].y - step * 11, w: step * 13.4, h: step * 17 };
}

/** Where a cryopod tooltip sits in a bigger picture, from its stat rows (panel is ~1.17 row-widths wide). */
export function findPod(lines: Line[]): Area | null {
	const rows = lines.filter(l => l.box?.length === 4 && podCells(norm(l.text)).length);
	if (rows.length < 2) return null;
	const xs = rows.flatMap(l => l.box!.map(p => p[0])), ys = rows.flatMap(l => l.box!.map(p => p[1]));
	const x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x;
	return { x: x - w * 0.12, y: y - w * 0.5, w: w * 1.2, h: Math.max(...ys) - y + w * 0.62 };
}

// ── checksum solver ─────────────────────────────────────────────────────────
/** Pick one candidate per cell: cheapest total that adds up to level − 1 (prefer even mutation levels). */
function solve(cells: Cand[][], target: number | null, limit = 8): { picks: Cand[]; ok: boolean } {
	const evenPenalty = (c: Cand) => (oddMut(c.t) ? 3 : 0);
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
	if (!hit || hit.cost > limit) return { picks: top, ok: false };
	return { picks: hit.path.map((j, i) => cells[i][j]), ok: true };
}

/** Every reading of every cell from several looks at the same picture; index matches LAYOUT_ROWS. */
export type Look = { result: ReadResult; cells: Cand[][] };

/**
 * No single look added up. Put the looks together: each stat may come from any of them, and
 * the level has to agree. Only used when all looks saw the same kind of panel.
 */
export function combineLooks(looks: Look[]): ReadResult | null {
	const layout = looks.find(l => l.result.layout)?.result.layout;
	if (layout !== 'vertical' && layout !== 'cryo') return null;
	const same = looks.filter(l => l.result.layout === layout);
	const votes = new Map<number, number>();
	for (const l of same) if (l.result.level !== null) votes.set(l.result.level, (votes.get(l.result.level) ?? 0) + 1);
	const level = [...votes].sort((a, b) => b[1] - a[1])[0]?.[0];
	if (level === undefined) return null;
	const names = LAYOUT_ROWS[layout];
	// A reading's cost is its average over the looks that read that row, so one odd look can't win.
	const cells = names.map((_, i) => {
		const seen = same.map(l => l.cells[i] ?? []).filter(c => c.length);
		const total = new Map<string, Cand>();
		for (const c of seen.flat()) total.set(c.t.join('|'), { t: c.t, cost: 0 });
		for (const [k, c] of total) c.cost = seen.reduce((sum, look) => sum + (look.find(x => x.t.join('|') === k)?.cost ?? 7), 0) / seen.length;
		return [...total.values()];
	});
	names.forEach((n, i) => { if (!cells[i].length && !MAIN.includes(n)) cells[i].push({ t: [0, 0, 0], cost: 0 }); });
	if (cells.some(c => !c.length)) return null;
	const { picks, ok } = solve(cells, level - 1, 24);
	const extra = picks.reduce((sum, p, i) => sum + p.cost - Math.min(...cells[i].map(c => c.cost)), 0);
	if (!ok || extra > 1 || picks.some(p => oddMut(p.t))) return null;
	const first = same.find(l => l.result.level === level)!.result;
	return { ...first, level, check: 'repaired', flagged: [], notes: [], stats: Object.fromEntries(names.map((n, i) => [n, picks[i].t])) };
}

// ── main entry ──────────────────────────────────────────────────────────────
export function readStatText(input: Line[] | string[]): ReadResult { return lookAt(input).result; }

export function lookAt(input: Line[] | string[]): Look {
	const lines = input.map(l => norm(typeof l === 'string' ? l : l.text)).filter(Boolean);
	const layout = detectLayout(lines);
	const res: ReadResult = { layout, level: null, speciesHint: null, title: lines.slice(0, 3).find(l => /[a-z]{2}/i.test(l) && !/^\W*(leve\w|lat)\b/i.test(l) && !/^\W*lat\s*:/i.test(l)) ?? null, gender: null, stats: {}, check: 'unchecked', flagged: [], notes: [] };
	if (!layout) { res.notes.push("Couldn't find a stat panel or egg tooltip in this picture."); return { result: res, cells: [] }; }

	res.level = findLevel(lines, layout);
	// "MK. V - LVL 818 (S-ACROCANTHOSAURUS)"
	if (layout === 'cryo') res.title = lines.find(l => /l[uv][l1i]?[.\s:]*\d+\s*\(/i.test(l)) ?? res.title;
	if (layout === 'cryo') res.counter = podCounter(lines);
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
	const withBoxes = input.map(l => (typeof l === 'string' ? { text: l } : l));
	const placed = layout === 'vertical' ? columnByPosition(withBoxes) : gridByPosition(withBoxes, layout);
	const tokens = (placed ?? gridRows(lines, layout).flat()).slice(0, names.length);
	const cells = tokens.map(t => (t === null ? [] : layout === 'egg' ? eggCell(t) : splits(t, 3)));
	const known = cells.map((c, i) => (c.length ? i : -1)).filter(i => i >= 0);
	if (!known.length) { res.notes.push('Found the panel but could not read any stats.'); return { result: res, cells }; }

	const target = res.level !== null ? res.level - 1 : null;
	const solved = solve(known.map(i => cells[i]), target);
	// With enough repairs almost any leftovers can be made to add up, so a match only counts
	// when all six main stats were read and no repair invented an odd mutation level.
	const complete = MAIN.every(n => known.includes(names.indexOf(n)));
	// The one-column panel is read at several sizes, so one look only counts if every stat's
	// likeliest reading already adds up: swapping in unlikely readings can hide a digit that was dropped elsewhere.
	const extra = solved.picks.reduce((sum, p, k) => sum + p.cost - cells[known[k]][0].cost, 0);
	const ok = solved.ok && complete && ((layout !== 'vertical' && layout !== 'cryo') || extra === 0) && !solved.picks.some(p => p.cost > 0 && oddMut(p.t));
	const picks = ok || !solved.ok ? solved.picks : known.map(i => cells[i][0]);
	known.forEach((i, k) => { res.stats[names[i]] = picks[k].t; });

	if (ok) res.check = picks.some(p => p.cost > 0) ? 'repaired' : 'verified';
	else if (target !== null) {
		res.check = 'mismatch';
		// the cells most likely wrong: any that needed a repair, else everything with an odd mutation level
		known.forEach((i, k) => { if (picks[k].cost > 0 || oddMut(picks[k].t)) res.flagged.push(names[i]); });
		if (!res.flagged.length) known.forEach(i => res.flagged.push(names[i]));
		res.notes.push(`Stats add up to level ${1 + picks.reduce((a, p) => a + p.t[0] + p.t[1] + p.t[2], 0)}, but the picture says ${res.level}. Check the highlighted stats.`);
	} else {
		known.forEach((i, k) => { if (picks[k].cost > 0 || oddMut(picks[k].t)) res.flagged.push(names[i]); });
		res.notes.push("Couldn't read the level, so the stats weren't double-checked.");
	}
	if (!ok) {
		// A missing line can shift the ones around it, so with one missing nothing is certain.
		const missing = MAIN.some(n => !res.stats[n]);
		// A dropped first digit ("53" read as "3") leaves a stat far below the rest.
		const bases = known.map((_, k) => picks[k].t[0]).filter(Boolean).sort((x, y) => x - y);
		const usual = bases[bases.length >> 1] ?? 0;
		known.forEach((i, k) => {
			const b = picks[k].t[0];
			if (!res.flagged.includes(names[i]) && ((missing && target !== null) || (target === null && layout !== 'egg') || (b > 0 && b < usual / 4))) res.flagged.push(names[i]);
		});
	}
	if (known.length < names.length - 2) res.notes.push(`Only found ${known.length} of ${names.length} stats.`);
	return { result: res, cells };
}
