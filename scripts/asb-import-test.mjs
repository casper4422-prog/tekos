// node --experimental-strip-types scripts/asb-import-test.mjs
// No public sample library exists, so this builds one exactly the way ASB's own classes save it
// (library/Creature.cs + CreatureCollection.cs, checked 2026-12-23): empty values left out, -1 for unknown.
import assert from 'node:assert/strict'; import fs from 'node:fs';
import { parseAsbLibrary } from '../src/lib/import/vaultImport.ts';
const rd = p => JSON.parse(fs.readFileSync(new URL(p, import.meta.url)));
const asb = rd('../static/asb-species.json');
const lookup = { names: asb.names, bp: asb.bp, tekos: rd('../src/lib/import/tekosSpecies.json') };
const g = n => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`;
const bps = Object.keys(asb.bp); const rex = bps.find(b => asb.bp[b] === 'Rex');
const base = i => ({ speciesBlueprint: rex, name: '', sex: 0, status: 0, guid: g(i), growingUntil: null });
const lib = (creatures, Game = 'ASA') => JSON.stringify({ FormatVersion: '1.13', creatures, creaturesValues: [], timerListEntries: [], incubationListEntries: [], maxDomLevel: 88, Game, modIDs: [], players: [], tribes: [], noteList: [] }, null, 1);
const r = parseAsbLibrary('\uFEFF' + lib([
	{ ...base(1), name: 'Big "Daddy" é', sex: 1, flags: 65, levelsWild: [50, 45, 300, 40, 41, 0, 0, 44, 51, 0, 0, 0], levelsDom: [10, 0, 0, 0, 0, 0, 0, 0, 20, 0, 0, 0], levelsMutated: [4, 0, 0, 0, 0, 0, 0, 0, 22, 0, 0, 0], isBred: true, motherGuid: g(9), mutationsMaternal: 13 },
	{ ...base(2), name: 'Unknown stats', sex: 2, status: 4, levelsWild: [-1, 45, 120, -1, 41, -1, -1, 44, 51, -1, -1, -1] },
	{ ...base(3), status: 1, levelsWild: [30, 30, 200, 30, 30, 0, 0, 30, 30, 0, 0, 0] },
	{ ...base(9), flags: 256 }
]), lookup);
assert.equal(r.error, undefined); assert.equal(r.rows.length, 3, 'placeholder parents skipped');
assert.deepEqual([r.rows[0].species, r.rows[0].gender, r.rows[0].level, r.rows[0].mutations.Melee, r.rows[0].domestic.Health, r.rows[0].mutsMaternal, r.rows[0].mutsPaternal], ['Rex', 'Male', 1 + 50 + 45 + 40 + 41 + 44 + 51 + 30 + 26, 22, 10, 13, 0]);
assert.equal(r.rows[1].baseStats.Health, undefined); assert.equal(r.rows[1].gender, 'Female'); assert.equal(r.rows[2].dead, true);
assert.match(parseAsbLibrary(lib([], 'ASE'), lookup).error, /Evolved/); assert.ok(parseAsbLibrary('nope', lookup).error); assert.ok(parseAsbLibrary('{}', lookup).error);
// every species ASB can save must land on a TekOS name, or be offered in the picker
const all = parseAsbLibrary(lib(bps.map((b, i) => ({ ...base(i), speciesBlueprint: b, name: 'x' }))), lookup);
const miss = new Set(all.rows.filter(x => !x.species).map(x => x.sourceSpecies));
for (const own of ['Reaper King', 'Giant Queen Bee', 'Tidepup (Large)', 'Ice Elemental', 'Tropical Crystal Wyvern']) assert.ok(!miss.has(own), own);
console.log(`ok: ${all.rows.length} ASB species entries, ${miss.size} names left for the picker (bosses, minions, wild-only)`);
