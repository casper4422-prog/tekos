/**
 * Vault import — turns an ARK Smart Breeding library (.asb) or a pasted spreadsheet
 * into preview rows for /specimens/import. Pure functions (no SvelteKit imports) so
 * they run in the browser and in tests.
 *
 * ASB library format (cadon/ARKStatsExtractor, library/Creature.cs + CreatureCollection.cs):
 *   { "FormatVersion": "1.13", "Game": "ASA" | "ASE", "creatures": [ {
 *       speciesBlueprint, name, sex (0 unknown · 1 male · 2 female), status (0 Available · 1 Dead ·
 *       2 Unavailable · 3 Obelisk · 4 Cryopod), owner, tribe, note,
 *       levelsWild[12], levelsMutated[12], levelsDom[12]   (-1 = unknown) } ] }
 * ASB stat order: 0 Health · 1 Stamina · 2 Torpidity · 3 Oxygen · 4 Food · 5 Water ·
 *                 6 Temperature · 7 Weight · 8 Damage(Melee) · 9 Speed · 10 Fortitude · 11 Crafting
 */

export type StatKey = 'Health' | 'Stamina' | 'Oxygen' | 'Food' | 'Weight' | 'Melee' | 'Speed' | 'Crafting';
export type StatBlock = Partial<Record<StatKey, number>>;
export type Issue = { level: 'error' | 'warn'; msg: string };

export type ImportRow = {
	key: string;              // stable id for the preview list
	name: string;
	species: string | null;   // TekOS species name, null = needs picking
	sourceSpecies: string;    // what the file called it
	gender: 'Male' | 'Female' | 'Unknown';
	level: number;
	baseStats: StatBlock;
	mutations: StatBlock;
	domestic: StatBlock;
	owner?: string;
	notes?: string;
	/** Lineage mutation counter (Ancestry screen). Separate from per-stat mutation levels. */
	mutsMaternal?: number;
	mutsPaternal?: number;
	/** Only the combined counter is known (e.g. ASB's MutationCount column). */
	mutsTotal?: number;
	dead: boolean;
	issues: Issue[];
};

export type SpeciesLookup = {
	names: Record<string, string>;   // ASB name → TekOS name
	bp: Record<string, string>;      // blueprint path → ASB name
	tekos: string[];                 // every TekOS species name (for exact matches + the picker)
};

export type ParseResult = { rows: ImportRow[]; error?: string; notes: string[] };

const ASB_INDEX: Array<[number, StatKey]> = [
	[0, 'Health'], [1, 'Stamina'], [3, 'Oxygen'], [4, 'Food'], [7, 'Weight'], [8, 'Melee'], [9, 'Speed'], [11, 'Crafting']
];
const MAX_ROWS = 5000;
/** Counters can reach hundreds of millions on long-bred lines; keep them exact up to 1e15. */
export const counterOf = (v: unknown): number | undefined => {
	const n = Math.trunc(Number(typeof v === 'string' ? v.replace(/[,\s]/g, '') : v));
	return Number.isFinite(n) && n >= 0 ? Math.min(n, 1e15) : undefined;
};
const clampLevel = (n: unknown) => {
	const v = Math.trunc(Number(n));
	return Number.isFinite(v) && v > 0 ? Math.min(v, 1000) : 0;
};

function makeSpeciesResolver(lookup: SpeciesLookup) {
	const lower = new Map(lookup.tekos.map(n => [n.toLowerCase(), n]));
	const asbLower = new Map(Object.entries(lookup.names).map(([k, v]) => [k.toLowerCase(), v]));
	return (raw: string): string | null => {
		const s = raw.trim().toLowerCase();
		if (!s) return null;
		return lower.get(s) ?? asbLower.get(s) ?? null;
	};
}

function levelOf(b: StatBlock, m: StatBlock, d: StatBlock): number {
	const sum = (x: StatBlock) => Object.values(x).reduce((a, v) => a + (v ?? 0), 0);
	return 1 + sum(b) + sum(m) + sum(d);
}

function finishIssues(r: ImportRow) {
	if (!r.species) r.issues.push({ level: 'error', msg: r.sourceSpecies ? `Unknown species "${r.sourceSpecies}" — pick one` : 'No species — pick one' });
	if (!r.name.trim()) r.issues.push({ level: 'warn', msg: 'No name — will import as "Unnamed"' });
	if (r.dead) r.issues.push({ level: 'warn', msg: 'Marked dead in ASB' });
	if (!r.baseStats.Health && !r.baseStats.Melee) r.issues.push({ level: 'warn', msg: 'No Health or Melee points — badges won\'t count it' });
	if (r.gender === 'Unknown') r.issues.push({ level: 'warn', msg: 'Gender unknown' });
	// Each mutation adds exactly 2 levels, so mutation levels are always even (Casper, 2026-12-22)
	const odd = Object.entries(r.mutations).filter(([, v]) => (v ?? 0) % 2 === 1).map(([k]) => k);
	if (odd.length) r.issues.push({ level: 'warn', msg: `Odd mutation levels in ${odd.join(', ')} — mutations always add 2, so check this` });
}

// ── ARK Smart Breeding library (.asb) ───────────────────────────────────
export function parseAsbLibrary(text: string, lookup: SpeciesLookup): ParseResult {
	let doc: unknown;
	try { doc = JSON.parse(text.replace(/^\uFEFF/, '')); } catch {
		return { rows: [], notes: [], error: 'That file isn\'t an ARK Smart Breeding library. In ASB use File → Save, then upload the .asb file.' };
	}
	const lib = doc as Record<string, unknown>;
	if (!lib || typeof lib !== 'object' || !Array.isArray(lib.creatures)) {
		return { rows: [], notes: [], error: 'No creatures found in that file. Make sure it\'s the library you save from ASB (File → Save).' };
	}
	const game = String(lib.Game ?? lib.game ?? '').toUpperCase();
	if (game === 'ASE') {
		return { rows: [], notes: [], error: 'That library is for ARK: Survival Evolved. TekOS is for ARK: Survival Ascended — open or create an ASA library in ASB.' };
	}
	const resolve = makeSpeciesResolver(lookup);
	// ASB keeps an empty placeholder for every unknown parent (flags bit 256) and hides them in
	// its own library, so they aren't tames anyone owns.
	const everything = (lib.creatures as unknown[]).filter((c): c is Record<string, unknown> => !!c && typeof c === 'object');
	const creatures = everything.filter(c => !(Number(c.flags) & 256));
	const notes: string[] = [];
	if (creatures.length < everything.length) notes.push(`Skipped ${everything.length - creatures.length} empty ${everything.length - creatures.length === 1 ? 'entry' : 'entries'} ASB keeps for unknown parents.`);
	if (creatures.length > MAX_ROWS) notes.push(`Only the first ${MAX_ROWS} of ${creatures.length} tames are shown.`);
	if (!game) notes.push('The file doesn\'t say which game it\'s for — assuming ASA.');

	const rows: ImportRow[] = creatures.slice(0, MAX_ROWS).map((c, i) => {
		const bp = String(c.speciesBlueprint ?? '');
		const asbName = lookup.bp[bp] ?? bp.split('/').pop()?.split('.')[0]?.replace(/_Character_BP.*$/i, '') ?? '';
		const lv = (arr: unknown, idx: number) => (Array.isArray(arr) ? clampLevel(arr[idx]) : 0);
		const baseStats: StatBlock = {}, mutations: StatBlock = {}, domestic: StatBlock = {};
		for (const [idx, k] of ASB_INDEX) {
			const w = lv(c.levelsWild, idx), m = lv(c.levelsMutated, idx), d = lv(c.levelsDom, idx);
			if (w) baseStats[k] = w;
			if (m) mutations[k] = m;
			if (d) domestic[k] = d;
		}
		const sex = Number(c.sex);
		const row: ImportRow = {
			key: `asb-${i}`,
			name: String(c.name ?? '').slice(0, 80),
			species: resolve(asbName),
			sourceSpecies: asbName,
			gender: sex === 1 ? 'Male' : sex === 2 ? 'Female' : 'Unknown',
			level: levelOf(baseStats, mutations, domestic),
			baseStats, mutations, domestic,
			owner: c.owner ? String(c.owner).slice(0, 80) : undefined,
			notes: c.note ? String(c.note).slice(0, 2000) : undefined,
			mutsMaternal: counterOf(c.mutationsMaternal) ?? 0,
			mutsPaternal: counterOf(c.mutationsPaternal) ?? 0,
			dead: Number(c.status) === 1,
			issues: []
		};
		finishIssues(row);
		return row;
	});
	return { rows, notes };
}

// ── Pasted spreadsheet (ASB "Export for Spreadsheet", or any sheet with a header row) ──
const STAT_WORDS: Array<[RegExp, StatKey]> = [
	[/^(hp|health|hlth)$/, 'Health'],
	[/^(st|sta|stam|stamina)$/, 'Stamina'],
	[/^(ox|oxy|oxygen)$/, 'Oxygen'],
	[/^(fo|food)$/, 'Food'],
	[/^(we|wgt|weight)$/, 'Weight'],
	[/^(dm|dmg|mel|melee|damage|meleedamage)$/, 'Melee'],
	[/^(sp|spd|speed|movementspeed)$/, 'Speed'],
	[/^(cr|cra|craft|crafting|craftingspeed)$/, 'Crafting']
];

type Col =
	| { kind: 'species' | 'name' | 'gender' | 'level' | 'owner' | 'notes' | 'status' | 'mutsM' | 'mutsP' | 'mutsT' }
	| { kind: 'stat'; stat: StatKey; part: 'base' | 'mut' | 'dom' }
	| { kind: 'ignore' };

function classifyHeader(h: string): Col {
	const raw = h.trim().toLowerCase();
	// ASB suffixes: _w wild, _m mutation, _d domestic, _b breeding VALUE, _v current VALUE (values aren't points — skip)
	const suffix = raw.match(/_(w|m|d|b|v)$/)?.[1];
	if (suffix === 'b' || suffix === 'v') return { kind: 'ignore' };
	let core = raw.replace(/_(w|m|d)$/, '');
	let part: 'base' | 'mut' | 'dom' = suffix === 'm' ? 'mut' : suffix === 'd' ? 'dom' : 'base';
	let flat = core.replace(/[^a-z]/g, '');
	// Lineage counters — checked before stat words so "Mutations" alone isn't read as a stat
	if (!suffix) {
		if (/^(matrilineal|maternal|mothermutations|mutationsmaternal|mutationsmother|mutsm)$/.test(flat)) return { kind: 'mutsM' };
		if (/^(patrilineal|paternal|fathermutations|mutationspaternal|mutationsfather|mutsp)$/.test(flat)) return { kind: 'mutsP' };
		if (/^(mutationcount|mutationcounter|mutations|totalmutations|muts)$/.test(flat)) return { kind: 'mutsT' };
	}
	if (!suffix) {
		if (/(mutations?|muts?)$/.test(flat) && flat.replace(/(mutations?|muts?)$/, '')) { part = 'mut'; flat = flat.replace(/(mutations?|muts?)$/, ''); }
		else if (/(domestic|dom)$/.test(flat) && flat.replace(/(domestic|dom)$/, '')) { part = 'dom'; flat = flat.replace(/(domestic|dom)$/, ''); }
		else if (/(wild|base)$/.test(flat) && flat.replace(/(wild|base)$/, '')) { flat = flat.replace(/(wild|base)$/, ''); }
	}
	for (const [re, stat] of STAT_WORDS) if (re.test(flat)) return { kind: 'stat', stat, part };
	if (/^(species|speciesname|dino|creature|type)$/.test(flat)) return { kind: 'species' };
	if (/^(name|nickname|creaturename)$/.test(flat)) return { kind: 'name' };
	if (/^(sex|gender)$/.test(flat)) return { kind: 'gender' };
	if (/^(level|lvl|totallevel)$/.test(flat)) return { kind: 'level' };
	if (/^owner$/.test(flat)) return { kind: 'owner' };
	if (/^(notes?|comments?)$/.test(flat)) return { kind: 'notes' };
	if (/^status$/.test(flat)) return { kind: 'status' };
	return { kind: 'ignore' };
}

function splitLines(text: string, delim: string): string[][] {
	// Small CSV/TSV reader: handles quoted cells with delimiters and doubled quotes.
	const out: string[][] = [];
	let row: string[] = [], cell = '', q = false;
	for (let i = 0; i < text.length; i++) {
		const ch = text[i];
		if (q) {
			if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
			else if (ch === '"') q = false;
			else cell += ch;
		} else if (ch === '"' && cell === '') q = true;
		else if (ch === delim) { row.push(cell); cell = ''; }
		else if (ch === '\n' || ch === '\r') {
			if (ch === '\r' && text[i + 1] === '\n') i++;
			row.push(cell); cell = '';
			if (row.some(c => c.trim())) out.push(row);
			row = [];
		} else cell += ch;
	}
	row.push(cell);
	if (row.some(c => c.trim())) out.push(row);
	return out;
}

export function parseTable(text: string, lookup: SpeciesLookup): ParseResult {
	const clean = text.replace(/^\uFEFF/, '').trim();
	if (!clean) return { rows: [], notes: [], error: 'Paste your rows first — include the header row.' };
	const firstLine = clean.split(/\r?\n/, 1)[0];
	const delim = firstLine.includes('\t') ? '\t' : firstLine.includes(';') && !firstLine.includes(',') ? ';' : ',';
	const lines = splitLines(clean, delim);
	if (lines.length < 2) return { rows: [], notes: [], error: 'Need a header row plus at least one tame.' };

	const cols = lines[0].map(classifyHeader);
	if (!cols.some(c => c.kind === 'species')) {
		return { rows: [], notes: [], error: 'Couldn\'t find a Species column in the header row. The first row must name the columns (Species, Name, HP, Melee…).' };
	}
	const notes: string[] = [];
	const hasMut = cols.some(c => c.kind === 'stat' && c.part === 'mut');
	const fromAsb = lines[0].some(h => /_w$/i.test(h.trim()));
	if (fromAsb && !hasMut) notes.push('No mutation columns found. In ASB, tick "Mutation levels" (and "Dom levels") in the spreadsheet-export settings to include them.');
	if (lines.length - 1 > MAX_ROWS) notes.push(`Only the first ${MAX_ROWS} of ${lines.length - 1} rows are shown.`);
	const resolve = makeSpeciesResolver(lookup);

	const rows: ImportRow[] = lines.slice(1, MAX_ROWS + 1).map((cells, i) => {
		const r: ImportRow = { key: `row-${i}`, name: '', species: null, sourceSpecies: '', gender: 'Unknown', level: 0, baseStats: {}, mutations: {}, domestic: {}, dead: false, issues: [] };
		let statedLevel = 0;
		cols.forEach((c, j) => {
			const v = (cells[j] ?? '').trim();
			if (!v) return;
			switch (c.kind) {
				case 'species': r.sourceSpecies = v.slice(0, 80); r.species = resolve(v); break;
				case 'name': r.name = v.slice(0, 80); break;
				case 'gender': { const g = v.toLowerCase(); r.gender = /^(m|male|♂|männlich|macho|mâle)/.test(g) ? 'Male' : /^(f|female|♀|weiblich|hembra|femelle)/.test(g) ? 'Female' : 'Unknown'; break; }
				case 'level': statedLevel = clampLevel(v); break;
				case 'owner': r.owner = v.slice(0, 80); break;
				case 'notes': r.notes = v.slice(0, 2000); break;
				case 'status': r.dead = /^dead$/i.test(v); break;
				case 'mutsM': r.mutsMaternal = counterOf(v); break;
				case 'mutsP': r.mutsPaternal = counterOf(v); break;
				case 'mutsT': r.mutsTotal = counterOf(v); break;
				case 'stat': {
					const n = clampLevel(v);
					if (!n) break;
					const target = c.part === 'mut' ? r.mutations : c.part === 'dom' ? r.domestic : r.baseStats;
					target[c.stat] = n;
					break;
				}
			}
		});
		const computed = levelOf(r.baseStats, r.mutations, r.domestic);
		r.level = statedLevel || computed;
		finishIssues(r);
		return r;
	});
	return { rows, notes };
}

/** Same tame already in the vault? species + name + wild Health/Melee is specific enough for a warning. */
export function dupKey(species: string | null, name: string, base: StatBlock): string {
	return `${(species ?? '').toLowerCase()}|${name.trim().toLowerCase()}|${base.Health ?? 0}|${base.Melee ?? 0}`;
}
