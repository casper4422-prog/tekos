// Scores src/lib/ocr/statText.ts against saved PaddleOCR output:
//  - ocr-fixtures/paddle-lines.json   PaddleOCR in Node (reference)
//  - ocr-fixtures/browser-lines.json  the real in-browser engine (src/lib/ocr/engine.ts), captured from Chrome
// Run: node --experimental-strip-types scripts/ocr-text-test.mjs
import fs from 'node:fs';
import { combineLooks, lookAt, readStatText } from '../src/lib/ocr/statText.ts';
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
process.exit(ok === all && !lied && !missed ? 0 : 1);
