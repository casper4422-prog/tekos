// node --experimental-strip-types scripts/rcon-test.mjs — game-log parsing, reminder timing helpers live in the app.
import assert from 'node:assert/strict';
import { parseLine } from '../src/lib/rcon/parse.ts';
const T = '[2026.12.23-15.00.00:123][ 45]2026.12.23_15.00.00: ';
const cases = [
	['Casper joined this ARK!', 'join', 'Casper joined this ARK'],
	['Casper left this ARK!', 'leave', 'Casper left this ARK'],
	['Tribe Nuggies, ID 123456: Day 5, 12:00:00: <RichColor Color="0, 1, 0, 1">Casper Tamed a Rex - Lvl 150 (Rex)!</>', 'tame', 'Casper Tamed a Rex - Lvl 150 (Rex)!'],
	['AdminCmd: Broadcast Restart in 10 minutes (PlayerName: Casper, ARKID: 12345, SteamID: 000)', 'announcement', 'Restart in 10 minutes'],
	['SERVER: Event tonight', 'announcement', 'Event tonight'],
	['AdminCmd: GiveItemNum 1 1 0 0 (PlayerName: Casper, ARKID: 12345, SteamID: 000)', null],
	['Alpha Broodmother Lysrix was defeated!', 'boss'],
	['Tribe Nuggies has defeated the Dragon Titan... Megapithecus', 'boss'],
	['Bob - Lvl 90 (Nuggies) was killed by Broodmother Lysrix - Lvl 1!', 'kill'],
	['Bob - Lvl 1 (Tribe of Bob) was killed!', 'kill'],
	['Bob (Bobby): I killed the Broodmother lol', 'chat'],
	['Bob (Bobby): SERVER: free stuff at evil.example', 'chat'],
	['Bob (Bobby): AdminCmd: Broadcast hi', 'chat'],
	['Log file open, 02/02/17 15:48:03', null]
];
for (const [line, kind, text] of cases) {
	const r = parseLine(T + line);
	assert.equal(r?.kind ?? null, kind, line);
	if (text) assert.equal(r.text, text);
	if (r) assert.equal(r.at.toISOString(), '2026-12-23T15:00:00.000Z');
	assert.ok(!r || !/12345|SteamID/.test(r.text), 'player ids must never be stored: ' + line);
}
assert.equal(parseLine('Server received, But no response!! '), null);
console.log(`${cases.length + 1} game-log checks passed`);
