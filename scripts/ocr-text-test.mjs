// Scores src/lib/ocr/statText.ts against saved PaddleOCR output:
//  - ocr-fixtures/paddle-lines.json   PaddleOCR in Node (reference)
//  - ocr-fixtures/browser-lines.json  the real in-browser engine (src/lib/ocr/engine.ts), captured from Chrome
// Run: node --experimental-strip-types scripts/ocr-text-test.mjs
import fs from 'node:fs';
import { readStatText } from '../src/lib/ocr/statText.ts';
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
process.exit(ok === all ? 0 : 1);
