// Builds src/lib/speciesCategory.json — species key → vault filter group, from static/species-database.js.
// Re-run after changing the species database:  node scripts/gen-species-category.mjs
import fs from 'node:fs';
import vm from 'node:vm';

const src = fs.readFileSync('static/species-database.js', 'utf8');
const sandbox = { window: {} };
vm.runInNewContext(src, sandbox);
const db = sandbox.window.EXPANDED_SPECIES_DATABASE ?? sandbox.window.SPECIES_DATABASE;
if (!db) throw new Error('species database did not load');

// database category → the 7 vault groups the UI already styles
const GROUP = { combat: 'combat', alpha: 'combat', flyer: 'flyer', aquatic: 'water', harvesting: 'resource',
	transport: 'mount', utility: 'utility', pet: 'utility', event: 'utility', boss: 'boss', titan: 'boss' };

const out = {};
const unknown = new Set();
for (const [key, s] of Object.entries(db)) {
	const cat = String(s?.category ?? '').toLowerCase();
	if (!GROUP[cat]) unknown.add(cat || '(none)');
	out[key] = GROUP[cat] ?? 'utility';
}
fs.writeFileSync('src/lib/speciesCategory.json', JSON.stringify(out));
const counts = Object.values(out).reduce((m, g) => ((m[g] = (m[g] ?? 0) + 1), m), {});
console.log(Object.keys(out).length, 'species ·', JSON.stringify(counts), unknown.size ? '· unmapped: ' + [...unknown].join(',') : '');
