// Title line of a photographed panel → species. Phone photos misread several letters at once
// ("BabyAnhylopauruo" for Baby Ankylosaurus), so this looks for the closest species and only
// answers when one is clearly closer than every other. Test: scripts/ocr-text-test.mjs.

/** In-game names that differ from the TekOS name. */
const ALSO: Record<string, string> = {
	Compsognathus: 'Compy', 'S-Ankylosaurus': 'S-Ankylo', Parasaurolophus: 'Parasaur', Quetzalcoatlus: 'Quetzal',
	'Ember Crystal Wyvern': 'Crystal Wyvern Ember', 'Tropical Crystal Wyvern': 'Crystal Wyvern Tropical', 'Blood Crystal Wyvern': 'Crystal Wyvern Blood',
	Sarco: 'Sarcosuchus', 'Aberrant Sarco': 'Aberrant Sarcosuchus', Spino: 'Spinosaurus', 'Aberrant Spino': 'Aberrant Spinosaurus', Pachy: 'Pachycephalosaurus'
};

const flat = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
// Shapes that blur into each other on a photo: half a mistake
const ALIKE = ['kh', 'sp', 'so', 'oe', 'oa', 'oc', 'ea', 'ec', 'il', 'l1', 'i1', 'o0', 'lt', 'it', 'nh', 'nu', 'un', 'nr', 'vy', 'uv', 'gq', 'gy', 'bh', 's5', 'sg', 'ij', 'ft', 'fr'];
const alike = new Set(ALIKE.flatMap(p => [p, p[1] + p[0]]));

function distance(a: string, b: string): number {
	let row = Array.from({ length: b.length + 1 }, (_, j) => j);
	for (let i = 1; i <= a.length; i++) {
		const next = [i];
		for (let j = 1; j <= b.length; j++) {
			const swap = a[i - 1] === b[j - 1] ? 0 : alike.has(a[i - 1] + b[j - 1]) ? 0.5 : 1;
			next[j] = Math.min(row[j - 1] + swap, row[j] + 1, next[j - 1] + 1);
		}
		row = next;
	}
	return row[b.length];
}

const STAGES = ['Baby', 'Juvenile', 'Adolescent'];

/** "BabyAnhylosaurus-Lul201" → "BabyAnhylosaurus" */
export const cleanTitle = (t: string) => t.replace(/\s*-?\s*l[uv][l1i]?[.\s:]*\d+.*$/i, '').trim();

export type NameMatch = { species: string | null; name: string | null };

/** `titles`: the title line from every look at the picture. No match → the first title is a custom name. */
export function matchTitle(titles: string[], speciesList: string[]): NameMatch {
	const cleaned = [...new Set(titles.map(cleanTitle).filter(Boolean))];
	const known = [...speciesList.map(s => [flat(s), s]), ...Object.entries(ALSO).filter(([, s]) => speciesList.includes(s)).map(([a, s]) => [flat(a), s])];
	let best: { species: string; stage: string | null; off: number } | null = null;
	for (const title of cleaned) {
		const whole = flat(title);
		const reads: Array<[string, string | null]> = [[whole, null]];
		for (const s of STAGES) {
			const n = s.length, rest = whole.slice(n);
			if (rest.length >= 3 && distance(whole.slice(0, n), s.toLowerCase()) <= (n > 4 ? 2 : 1)) reads.unshift([rest, s]);
		}
		for (const [text, stage] of reads) {
			const near = new Map<string, number>();
			for (const [k, s] of known) {
				if (Math.abs(k.length - text.length) > 3) continue;
				const d = distance(text, k);
				if (d < (near.get(s) ?? 99)) near.set(s, d);
			}
			const [first, second] = [...near].sort((a, b) => a[1] - b[1]);
			if (!first) continue;
			// Without "Baby" in front it could be a name the player made up, so allow fewer misreads
			const allowed = text.length < 5 ? 0 : text.length * (stage ? 0.25 : 0.17);
			if (first[1] > allowed || (first[1] > 0 && second && second[1] - first[1] < 1)) continue;
			if (!best || first[1] < best.off) best = { species: first[0], stage, off: first[1] };
		}
	}
	if (best) return { species: best.species, name: best.stage ? `${best.stage} ${best.species}` : best.species };
	return { species: null, name: cleaned[0] ?? null };
}

/** Cryopod title: "MK. V - LVL 818 (S-ACROCANTHOSAURUS)" → its name, and the species from the brackets. */
export function matchPodTitle(titles: string[], speciesList: string[]): NameMatch {
	const inside = titles.map(t => t.match(/l[uv][l1i]?[.\s:]*\d+\s*\(([^()]+)\)?/i)?.[1]).filter((t): t is string => !!t);
	const title = matchTitle(titles, speciesList), species = matchTitle(inside, speciesList).species ?? title.species;
	return { species, name: title.species === species ? title.name : cleanTitle(titles[0] ?? '') || null };
}
