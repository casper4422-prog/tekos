# ARK Boss Arena Caps

**Never backfill `maxPlayers` / `maxTames` from memory or guesses — always get the canonical numbers from `ark.wiki.gg` or the user.**

## Canonical ASA boss arena caps (per ark.wiki.gg/wiki/Boss_Arenas, verified 2026-05-30)

- **All standard arenas: 10 survivors / 20 tames.** Brood / Mega / Dragon / Manticore / Center combo / Rockwell / King Titan / Nunatak / Grendel / Lost King & Queen / Hydraskos / Natrix / Thodes / Thanatos / Crystal Wyvern Queen / Dinopithecus King / Fenrisúlfr — all 10/20.
- **Tek Cave (Overseer) exception:** 10 survivors / 40 tames TOTAL but only **20 per warp**. Use 20 in war-room UIs since that's the practical per-engagement cap.
- **Field tames (Forest / Ice / Desert Titan), world bosses (Iceworm Queen, Thanatos), Astraeos minibosses, coming-soon stubs:** default to 10/20 — same cap as standard arenas, matches the war-room flow.

## Why

I got the same number wrong ≥5 times before this rule got written down. Wrong caps break the readiness widget, squad slot grid, and creature-commit limit. The user verifies in-game so the cost of a wrong number is the user's annoyance, not silent breakage.

## How to apply

When touching the `BOSSES` array in [`src/routes/overseer/+page.svelte`](../../src/routes/overseer/+page.svelte) or any `maxPlayers` / `maxTames` field:
- Default is **10 / 20** for every boss unless this memory says otherwise
- If a new boss/map ships, look it up on `ark.wiki.gg` BEFORE picking a number
- Never invent numbers based on "ASA standard" — get them from the wiki or the user

## Related risk

Tribute amounts on the same array were originally invented (5/10/15 per tier). **Fixed 2026-12-18:** every per-tier tribute (Brood, Mega, Dragon, Overseer, Manticore, Rockwell, King Titan, Hydraskos, Natrix, Thodes, Nunatak, Grendel, Lost King & Queen) was re-entered from `ark.wiki.gg`. Real pattern for the Island-style bosses: Gamma = artifacts only, Beta = ×5 apex drops, Alpha = ×10. Astraeos wiki tables merge the artifact cell into the Gamma column; treated as every tier, matching their Island equivalents. Same rule as caps: never invent a count.


## Second-source check (2026-12-18)

Every tribute was re-checked against non-wiki sources (arkcommands.com, arkstatus.com, dinoindex.com, wikily.gg, sportskeeda, dotesports, quietlyascended, Dododex, gamesomg).

- **Confirmed by 2+ sources:** Broodmother, Megapithecus, Dragon, Overseer (lvl 60/80/100), Manticore, Rockwell, King Titan, Grendel, Natrix, Thodes, Abyssalus, Shallocis, Colossus, Kroaratos, Lost King & Queen, Moeder (mission, no tribute), Drathorak tame chance 25/50/75% (since v101.19).
- **Fixed:** Nunatak (artifacts at every tier, not Gamma only), The Center (own combined tribute: lvl 70/80/90, six artifacts every tier, ten apex drops ×10 Beta / ×25 Alpha — single source: arkcommands.com), Drathorak (portal recipe from Dododex + gamesomg; the wiki listed levels only).
- **Disputed:** Hydraskos — arkstatus, wikily and the wiki say artifacts only on Gamma / ×5 Beta / ×10 Alpha (what we show); blendsgaming says apex drops on Gamma too. Kept the majority.
- **Unconfirmed for ASA:** Master Controller mission counts 58/116/168 (every source cites the ASE numbers).
- **Lesson:** the wiki's merged table cells read as "Gamma only" through the page summarizer — that caused the Nunatak error. Verify artifact rows against a second source.
- **Fixed 2026-12-30:** Forest, Ice and Desert Titan, Minotarchos and Erymanthian & Kalydonios said "No tribute". They all have one on the wiki (Minotarchos' is in its Combat section). Pulmonoscorpius Monarch roams Pyranthos, it isn't in a cave.
