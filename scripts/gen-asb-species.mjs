// Builds static/asb-species.json — maps ARK Smart Breeding species to TekOS species names.
// Usage: node scripts/gen-asb-species.mjs <path to ARKStatsExtractor/ARKBreedingStats/json/values>
// Re-run when ASB adds creatures or TekOS's species list changes.
import fs from 'node:fs';
import path from 'node:path';

const dir = process.argv[2];
if (!dir) { console.error('Pass the ASB json/values folder'); process.exit(1); }
const load = f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).species ?? [];
const asb = [...load('ASA-values.json'), ...load('values.json')].filter(s => s.blueprintPath && s.name);

// Only creatures a player can own (the vault list) — wild-only/boss creatures can't be imported.
const tekos = new Set(Object.entries(JSON.parse(fs.readFileSync('data/species.json', 'utf8')))
	.filter(([, e]) => e.obtain !== 'wild' && e.obtain !== 'hidden').map(([k]) => k));

// ASB short names → TekOS names. Only add pairs that are certainly the same creature.
const ALIASES = {
	'Reaper King': 'Reaper', 'Giant Queen Bee': 'Giant Bee', 'Tidepup (Large)': 'Tidepup', 'Tidepup (Small)': 'Tidepup',
	'Chalk Elemental': 'Chalk Golem', 'Ice Elemental': 'Ice Golem', 'Scrap Elemental': 'Scrap Golem',
	'Blood Crystal Wyvern': 'Crystal Wyvern Blood', 'Ember Crystal Wyvern': 'Crystal Wyvern Ember', 'Tropical Crystal Wyvern': 'Crystal Wyvern Tropical',
	'Sarco': 'Sarcosuchus', 'Aberrant Sarco': 'Aberrant Sarcosuchus',
	'Spino': 'Spinosaurus', 'Aberrant Spino': 'Aberrant Spinosaurus', 'X-Spino': 'X-Spinosaurus',
	'Pachy': 'Pachycephalosaurus',
	'Exo-Mek': 'Exo-mek',
	'Skeletal Bronto': 'Skeletal Brontosaurus', 'Skeletal Stego': 'Skeletal Stegosaurus', 'Skeletal Trike': 'Skeletal Triceratops',
	'Titanomyrma Drone': 'Titanomyrma', 'Titanomyrma Soldier': 'Titanomyrma',
	'Drakeling (Autumn)': 'Autumn Drakeling', 'Drakeling (Spring)': 'Spring Drakeling',
	'Drakeling (Summer)': 'Drakeling', 'Drakeling (Winter)': 'Winter Drakeling'
};

const names = {};   // ASB name → TekOS name (only when we know it)
for (const s of asb) {
	if (tekos.has(s.name)) names[s.name] = s.name;
	else if (ALIASES[s.name] && tekos.has(ALIASES[s.name])) names[s.name] = ALIASES[s.name];
}
// Old TekOS / in-game names people may still have in a sheet.
for (const [from, to] of [['Moro Rex', 'Moro Rex Gen 1'], ['Moro Raptor', 'Moro Raptor Gen 1'], ['MoroRex Gen2', 'Moro Rex Gen 2']]) if (tekos.has(to)) names[from] = to;
const bp = {};      // blueprint path → ASB name (all of them, so unknowns can still show ASB's name)
for (const s of asb) if (!(s.blueprintPath in bp)) bp[s.blueprintPath] = s.name;

fs.writeFileSync('static/asb-species.json', JSON.stringify({ generated: new Date().toISOString().slice(0, 10), names, bp }));
// TekOS species names, used by the import page (picker) and the bulk endpoint (validation).
fs.writeFileSync('src/lib/import/tekosSpecies.json', JSON.stringify([...tekos].sort((a, b) => a.localeCompare(b))));
const mapped = Object.values(bp).filter(n => names[n]).length;
console.log(`blueprints: ${Object.keys(bp).length} (${mapped} map to a TekOS species) · ASB names known: ${Object.keys(names).length}`);
const badAlias = Object.entries(ALIASES).filter(([, t]) => !tekos.has(t)).map(([a]) => a);
if (badAlias.length) console.log('aliases whose TekOS name is missing:', badAlias.join(', '));
