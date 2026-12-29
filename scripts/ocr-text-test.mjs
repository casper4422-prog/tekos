// Scores src/lib/ocr/statText.ts against saved PaddleOCR output:
//  - ocr-fixtures/paddle-lines.json   PaddleOCR in Node (reference)
//  - ocr-fixtures/browser-lines.json  the real in-browser engine (src/lib/ocr/engine.ts), captured from Chrome
// Run: node --experimental-strip-types scripts/ocr-text-test.mjs
import fs from 'node:fs';
import { matchPodTitle, matchTitle } from '../src/lib/ocr/speciesName.ts';
import { agreeCounter, combineLooks, lookAt, readStatText } from '../src/lib/ocr/statText.ts';
const sets = ['paddle-lines', 'browser-lines'].map(n => [n, JSON.parse(fs.readFileSync(new URL(`./ocr-fixtures/${n}.json`, import.meta.url)))]);
// Ground truth: .claude/memory/ocr-ground-truth.md
const T = (s) => s.split('|').map(Number);
const truth = {
	giga: { level: 304, Health: '51|0|0', Stamina: '53|0|0', Food: '47|0|0', Weight: '47|0|0', Oxygen: '55|0|0', Melee: '50|0|0' },
	mororex: { level: 528, Health: '53|26|0', Stamina: '55|6|0', Food: '42|2|0', Weight: '55|12|0', Oxygen: '32|0|0', Melee: '56|188|0' },
	'lightning-wyvern': { level: 334, Health: '59|0|0', Stamina: '52|0|0', Food: '50|0|0', Weight: '62|0|0', Oxygen: '53|0|0', Melee: '57|0|0' },
	'4wolf': { level: 345, Health: '65|0|0', Stamina: '51|0|0', Food: '52|0|0', Weight: '59|0|0', Oxygen: '61|0|0', Melee: '56|0|0' },
	alap: { level: 287, Health: '52|0|0', Stamina: '43|0|0', Food: '46|0|0', Weight: '46|0|0', Oxygen: '48|0|0', Melee: '51|0|0' },
	'egg-gargantar-310-phone': { level: 310, Health: '52|4|0', Stamina: '40|2|0', Weight: '44|10|0', Melee: '50|12|0', Oxygen: '48|0|0', Food: '45|2|0' },
	// burrowbuck / unicorn: no hand-entered truth yet — these values add up exactly to the
	// level printed on the panel (312 / 269), so they're checksum-confirmed.
	burrowbuck: { level: 312, Health: '58|0|0', Stamina: '46|0|0', Food: '46|0|0', Weight: '59|0|0', Oxygen: '50|0|0', Melee: '52|0|0' },
	unicorn: { level: 269, Health: '49|0|0', Stamina: '40|0|0', Food: '41|0|0', Weight: '51|0|0', Oxygen: '48|0|0', Melee: '39|0|0' },
	'egg-sgargantar-407-phone': { level: null, Health: '52|18|0', Stamina: '42|18|0', Weight: '44|32|0', Melee: '51|16|0', Oxygen: '48|20|0', Food: '53|14|0' }
};
let ok = 0, all = 0;
for (const [setName, lines] of sets) {
console.log(`\n── ${setName}`);
for (const [name, want] of Object.entries(truth)) {
	if (!lines[name]) continue;
	const r = readStatText(lines[name]);
	const bad = [];
	for (const [k, v] of Object.entries(want)) {
		if (k === 'level') { if (v !== null && r.level !== v) bad.push(`level ${r.level}≠${v}`); continue; }
		all++;
		const got = r.stats[k]?.join('|');
		if (got === v) ok++; else bad.push(`${k} ${got ?? '—'}≠${v}`);
	}
	console.log(`${bad.length ? '✗' : '✓'} ${name.padEnd(26)} ${r.layout?.padEnd(8)} lvl ${String(r.level).padEnd(4)} ${r.check.padEnd(9)} ${bad.join(', ')}${r.speciesHint ? '  species: ' + r.speciesHint : ''}${r.flagged.length ? '  flagged: ' + r.flagged.join(',') : ''}`);
}
}
console.log(`\n${ok}/${all} stats correct`);

// Rough phone-style copies of every sample (blur, dark, glare, 4° tilt, low quality, 12 MP noise...).
// Not every stat can be read from those, but a wrong one must never be called checked.
const rough = JSON.parse(fs.readFileSync(new URL('./ocr-fixtures/rough-lines.json', import.meta.url)));
const by = {}; let lied = 0;
for (const [key, lines] of Object.entries(rough)) {
	const [name, kind] = key.split('__');
	const r = readStatText(lines); by[kind] ??= [0, 0]; const bad = [];
	for (const [k, v] of Object.entries(truth[name])) {
		if (k === 'level') continue;
		by[kind][1]++;
		const got = r.stats[k]?.join('|');
		if (got === v) by[kind][0]++;
		else { bad.push(`${k} ${got ?? '-'}≠${v}`); if (got && (r.check === 'verified' || (r.check !== 'unchecked' && !r.flagged.includes(k)))) lied++; }
	}
	if (bad.length) console.log(`  ${key} ${r.check} ${bad.join(', ')}`);
}
console.log(Object.entries(by).map(([k, [a, b]]) => `${k} ${a}/${b}`).join(' · '), `· wrong but not flagged: ${lied}`);

// Casper's phone photos of his monitor (Baby Ankylosaurus, 2026-12-28), read at five sizes and put together.
const BABY = { Health: '38|0|0', Stamina: '29|0|0', Food: '34|0|0', Weight: '31|0|0', Oxygen: '34|0|0', Melee: '34|0|0' };
let missed = 0;
for (const [name, sizes] of Object.entries(JSON.parse(fs.readFileSync(new URL('./ocr-fixtures/monitor-photo-looks.json', import.meta.url))))) {
	const looks = sizes.map(l => lookAt(l));
	const right = r => r && r.level === 201 && Object.entries(BABY).every(([k, v]) => r.stats[k]?.join('|') === v);
	const falseOk = looks.some(l => ['verified', 'repaired'].includes(l.result.check) && !right(l.result));
	const good = right(combineLooks(looks)) && !falseOk;
	if (!good) missed++;
	console.log(`${good ? '✓' : '✗'} ${name} from ${looks.length} looks`);
}

// Casper's cryopod tooltip (S-Acrocanthosaurus, 255-capped mutations, 2026-12-29) at five sizes.
{
	const POD = { Health: '57|255|0', Stamina: '49|0|0', Weight: '48|0|0', Melee: '58|255|0', Oxygen: '45|0|0', Food: '50|0|0' };
	const looks = Object.values(JSON.parse(fs.readFileSync(new URL('./ocr-fixtures/cryopod-looks.json', import.meta.url)))).map(l => lookAt(l));
	const right = r => r?.layout === 'cryo' && r.level === 818 && Object.entries(POD).every(([k, v]) => r.stats[k]?.join('|') === v);
	const good = right(combineLooks(looks)) && looks.every(l => l.result.check === 'mismatch' || right(l.result));
	const m = matchPodTitle(looks.map(l => l.result.title), JSON.parse(fs.readFileSync(new URL('../src/lib/import/tekosSpecies.json', import.meta.url))));
	if (!good || m.species !== 'S-Acrocanthosaurus' || m.name !== 'MK.V') { missed++; console.log('✗ cryopod', m); } else console.log('✓ cryopod tooltip');
}

// Its lineage counter: both sides or nothing, and the looks have to agree.
{
	const looks = Object.values(JSON.parse(fs.readFileSync(new URL('./ocr-fixtures/cryopod-looks.json', import.meta.url))));
	const read = line => lookAt(looks[1].map(l => (/mutations/i.test(l.text) ? { ...l, text: line } : l))).result.counter;
	const C = (m, p) => ({ maternal: m, paternal: p });
	const cases = [
		...looks.map(l => [lookAt(l).result.counter, C(0, 256)]),
		[read('12,422 Mutations (Mat.) 7,571 Mutations (Pat.)'), C(12422, 7571)],
		[read('OMutations(Mat.)256Mutations'), C(0, 256)],
		[read('256 Mutations'), null],
		[read('0 Mutations (Mat.)'), null],
		[read('x3 Mutations (Mat.) 256 Mutations'), null],
		[agreeCounter([C(0, 256), C(0, 256), C(0, 25)]), C(0, 256)],
		[agreeCounter([C(0, 256), C(0, 25)]), null],
		[agreeCounter([null, undefined]), null]
	];
	const bad = cases.filter(([got, want]) => JSON.stringify(got) !== JSON.stringify(want));
	missed += bad.length;
	console.log(bad.length ? '✗ mutation counter' : `✓ mutation counter (${cases.length} cases)`, ...bad.map(b => JSON.stringify(b)));
}

// Name line → species, including what Casper's phone made of "Baby Ankylosaurus".
const SPECIES = JSON.parse(fs.readFileSync(new URL('../src/lib/import/tekosSpecies.json', import.meta.url)));
const NAMES = [
	['BabyAnhylopauruo', 'Ankylosaurus', 'Baby Ankylosaurus'], ['BabyAnhylosaurus-Lvl201', 'Ankylosaurus', 'Baby Ankylosaurus'],
	['Ankylosaurus-Lul 201', 'Ankylosaurus', 'Ankylosaurus'], ['S-Desmodus', 'S-Desmodus', 'S-Desmodus'], ['Baby Rex - Lvl 150', 'Rex', 'Baby Rex'],
	['Juvenile Spino', 'Spinosaurus', 'Juvenile Spinosaurus'], ['Hauler', null, 'Hauler'], ['Alap', null, 'Alap'], ['Big Bertha', null, 'Big Bertha'], ['Babylon', null, 'Babylon'], ['Rexy', null, 'Rexy']
];
for (const [title, species, name] of NAMES) {
	const m = matchTitle([title], SPECIES);
	if (m.species !== species || m.name !== name) { missed++; console.log(`✗ "${title}" → ${m.species} / ${m.name}`); }
}
for (const s of SPECIES) for (const t of [s, 'Baby ' + s]) if (matchTitle([t], SPECIES).species !== s) { missed++; console.log(`✗ "${t}" → ${matchTitle([t], SPECIES).species}`); }
// Every species with 1–3 random wrong letters: a miss is fine, a different species is not.
let seed = 7; const rnd = n => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
const tally = { right: 0, none: 0, wrong: 0 };
for (const s of SPECIES) for (let k = 1; k <= 3; k++) {
	const a = [...('Baby ' + s)];
	for (let i = 0; i < k; i++) a[5 + rnd(a.length - 5)] = 'abcdefghilmnoprstu'[rnd(18)];
	const got = matchTitle([a.join('')], SPECIES).species;
	tally[got === s ? 'right' : got ? 'wrong' : 'none']++;
	if (got && got !== s) console.log(`  "${a.join('')}" → ${got}`);
}
console.log('misread names:', JSON.stringify(tally));
process.exit(ok === all && !lied && !missed ? 0 : 1);
