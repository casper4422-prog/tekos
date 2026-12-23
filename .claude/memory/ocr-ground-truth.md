# TekOS — OCR Ground Truth (test fixtures)

**Purpose:** Stop re-asking the user for known-correct stat values every session.
This file is the canonical record of what each test screenshot *should* read.

When iterating on the screenshot OCR (`src/routes/specimens/add/+page.svelte`),
verify against THIS file. Do not ask the user for values that are already here.

## How to use

1. Each test screenshot goes in `scripts/ocr-fixtures/samples/` (committed to the repo).
2. Each gets a row in the table below with its real in-game values.
3. A fix is "verified" only when the pipeline reproduces every value here.

Format per stat is `base|mut|dom` (matches the panel's `(base | mut | dom)`
bracket and the debug log). **base** = wild/heritable, **mut** = mutation counter,
**dom** = post-tame leveling (NOT heritable). For breeding correctness, `base` and
`mut` are the must-get-right columns; `dom` is nice-to-have.

Torpor and Speed are never breedable stats — leave them out. `CRA` = Crafting
Skill, which only SOME species have (see "Crafting" note below). Use `—` for a
stat the species/panel doesn't have.

## Fixtures

| Screenshot file | Species | Name | Level | HP | STA | FOOD | WGT | OXY | MEL | CRA |
|---|---|---|---|---|---|---|---|---|---|---|
| `andromeda-01.png` | _(fill)_ | Andromeda | _(fill)_ | `59|10|21` | `48|0|0` | `55|2|0` | `59|0|23` | `38|0|0` | `56|4|13` | `—` |
| `giga.jpg` | Giganotosaurus | _(unnamed→species)_ | 304 | `51|0|0` | `53|0|0` | `47|0|0` | `47|0|0` | `55|0|0` | `50|0|0` | `—` |
| `mororex.png` | _(custom name)_ | MoroRex Gen2 | 528 | `53|26|0` | `55|6|0` | `42|2|0` | `55|12|0` | `32|0|0` | `56|188|0` | `—` |
| `lightning-wyvern.png` (2-col) | Lightning Wyvern | 334 | `59|0|0` | `52|0|0` | `50|0|0` | `62|0|0` | `53|0|0` | `57|0|0` | `—` |
| `4wolf.webp` (2-col) | 4wolf | 345 | `65|0|0` | `51|0|0` | `52|0|0` | `59|0|0` | `61|0|0` | `56|0|0` | `—` |
| `alap.jpg` ⚠️VERTICAL | _(name)_ Alap | 287 | `52|0|0` | `43|0|0` | `46|0|0` | `46|0|0` | `48|0|0` | `51|0|0` | `—` |

> `giga.jpg` is a REAL phone photo of a screen (recovered from the session
> transcript 2026-06-27) — the true target input: glare, slight skew, the
> translucent panel's scene bleed-through, and `/` separators. Tribe is Andromeda;
> creature unnamed so the title shows the species. Color regions (0–5):
> `45, —, —, —, 63, 25`. Local harness: `scripts/ocr-harness.mjs`.

> Ground truth confirmed by the user 2026-06-12. This creature has **no Crafting
> stat** — correct behavior is to leave CRA blank, not invent one.

## What the OCR got wrong on this fixture (commit `0915dfd`)

Verified against the truth row above:

| Stat | Truth | OCR read | Verdict |
|---|---|---|---|
| HP | `59|10|21` | `1|0|2` | ❌ all three wrong — HP row mis-segmented (raw text was garbage `"7/7 6210"`) |
| STA | `48|0|0` | `48|0|0` | ✅ |
| FOOD | `55|2|0` | `5|2|0` | ❌ base dropped a digit (`55`→`5`); raw bracket fused as `55| 210` |
| WGT | `59|0|23` | `59|0|23` | ✅ |
| OXY | `38|0|0` | `38|0|0` | ✅ |
| MEL | `56|4|13` | `56|4|3` | ❌ dom dropped leading digit (`13`→`3`); base+mut OK |
| CRA | `—` | (none) | ✅ correctly absent |

**Takeaway:** the dense HP row is the big failure; FOOD/MEL are single-digit drops
in the multi-digit components. base+mut land on 4/6 stats; the misses are all
digit-count (segmentation) errors, not wrong-row mapping.

## Crafting (CRA) — species-conditional

Crafting Skill is NOT on every creature's panel — only species that have it show
a second `%` row after Melee. **Which species have crafting lives in the species
database** (`static/species-database.js`). When mapping `%`-rows to MEL/CRA, a
creature without crafting has exactly one `%` row (Melee); one *with* crafting has
two. Use the species DB to know whether to expect a CRA value rather than guessing
from row count alone. (TODO: confirm the exact field name in species-database.js
that flags crafting-capable species.)


> ⚠️ VERTICAL fixtures (not yet handled): `burrowbuck.webp` (HP58 STA46 FOOD46 WGT59 OXY50 MEL52), `unicorn.webp` (HP49 STA40 FOOD41 WGT51 OXY48 MEL39). Both Awesome-Spyglass vertical panels w/ location text.
> 2-COLUMN reader verified 4/4: giga, mororex, lightning-wyvern, 4wolf.
## Level checksum (shipped 2026-12-18)

**Invariant:** `level = 1 + sum of every base + mut + dom point on the panel`
(Speed included, Torpor excluded). Holds exactly on all 5 fixtures with a known
level (giga 304, mororex 528, lightning-wyvern 334, 4wolf 345, alap 287).

`src/lib/ocr/levelCheck.ts` uses it to pick between each cell's OCR candidates:
- Dropping a phantom "7" (the `/` separator misread — `/0` → `70`) is cheap and
  auto-applied. This was the ONLY error left on the 2-column fixtures.
- Any real digit change is never auto-applied (a misread LEVEL looks identical);
  the player is pointed at that cell instead.
- Harness: `node --experimental-strip-types scripts/ocr-harness.mjs <file> <level>`
  → giga, mororex, lightning-wyvern, 4wolf all come out 100% (base + mut + dom).

## Phone photo of an EGG tooltip (saved 2026-12-22, for the future phone picture reader)

`scripts/ocr-fixtures/samples/egg-gargantar-310-phone.png`: a phone camera photo of a monitor (angled, glare, moiré), not a screenshot. This is a **different panel** from the Tek/u+ binocular panel: the egg inventory tooltip, which shows the egg's two parents side by side. The egg's own stats are **not** listed.

- Title: `CS Male Gargantar (310)`. Egg is male (♂), Incubation 100%, Health 100%, Spoils in 4:13:59:06.
- Colour tiles: 0, 60, 60, 0, 78, 28.
- Left parent: `Gargantar - Lvl 280 (Gargantar)`, 0 mutations.
- Right parent: `Gargantar - Lvl 310 (Gargantar)`, 15 mutations.
- Stat grid, read as two columns of icon + value + (bracket):
  - Health 52 (4) · Stamina 40 (2)
  - Weight 44 (10) · Melee 50 (12)
  - Oxygen 48 · Food 45 (2)
  - Speed 0 · bottom-right hand/arrow icon 100%
- **Bracket = levels from mutations (Casper confirmed 2026-12-22).** So `52 (4)` reads as 52 wild points plus 4 mutation levels, which maps straight to TekOS `baseStats` / `mutations`.
- Grid layout (same in both photos): left column Health, Weight, Oxygen, Speed; right column Stamina, Melee, Food, then a footprint icon showing 100%.
- **The grid is the BABY's own stats, pre-hatch, including mutation levels (Casper confirmed 2026-12-22).** So an egg photo is enough to log the baby. The two parent lines above it are just the parents' level and mutation counter. Still unknown: the footprint 100% (not needed for stats).

## Second egg photo (saved 2026-12-22)

`scripts/ocr-fixtures/samples/egg-sgargantar-407-phone.png`: the same tooltip type, female egg (♀), Spoils in 7:18:50:5x, right edge cropped.

- Colour tiles visible: 72 (cut off), 245, 18, 30, 128 (cut off).
- Left parent: `S-Gargantar - Lvl 407 (S-Gargantar)` (name cut off on the left), `838340352 mutations`. Right parent: `S-Gargantar - Lvl 407`, `1228313472…` (cut off). **These are real, not junk** (Casper, 2026-12-22): it's the lineage **mutation counter**, which every generation adds up from BOTH parents, so long-bred lines reach huge numbers. It is NOT the number of mutation levels the tame carries; those are the bracket numbers per stat. Read and store it as a separate field; never derive stat mutations from it.
- Stats (wild + mutation levels):
  - Health 52 (18) · Stamina 42 (18)
  - Weight 44 (32) · Melee 51 (16)
  - Oxygen 48 (20) · Food 53 (14)
  - Speed 0 · footprint 100%
