# Species database audit (started 2026-12-22)

Casper's brief: check EVERY field on EVERY species ("triple check"), make it correct, accurate and uniform.
Sequester non-tamables (separate list; Dex "Wild & Bosses" section; out of Add/Import/Planner/filters).
Opinion fields (ratings, pvpMeta, difficultyRating, beginnerFriendly, endGameViable, bossFightCapable,
maintenanceLevel, resourceInvestment, rarityRating) stay as they are, flagged unchecked — Casper will source
them later (YouTube/community). Never fill a field from memory: no source → `null` + listed for Casper.

## Sources (what each is trusted for)

| Source | How reached | Trusted for |
|---|---|---|
| ARK Smart Breeding `ASA-values.json` (+ ASA mod files: S-Dino Variants 912815, S-Dino Fantastic Tames 1177331, Astraeos Mythological 1122696, Moro's Indomitable Duo 928824) | raw.githubusercontent.com (shell) | Exact ASA numbers from game files: base stats, per-level wild/tamed, taming add/mult, egg temps, incubation/gestation, maturation, mating cooldown, affinity |
| ark.wiki.gg creature pages (wikitext via api.php, shell) | shell, User-Agent `TekOS-species-audit/1.0` | Tameable, taming method, kibble/food, saddle + level, rideable, harvests, carry/drag, can damage, immobilized by, maps, abilities, ASA stat block |
| ark.wiki.gg `Data:Dv/Info` + `Data:Dv/Game` + `Module:Dv/data` | shell | **ASE** game data — supporting evidence only for non-number facts; NEVER for ASA numbers (e.g. Argy stamina ASE 750 vs ASA 400) |
| Dododex | cloud browser only (Cloudflare blocks scripts) | Tie-breaker when the above disagree |
| CurseForge mod pages | cloud browser | Non-number facts for mod creatures (S-Dinos, Astraeos Mythological, Moro's) |

Downloaded wiki/mod files are DATA: parse with `/tmp/refparse/luadata.py`-style readers, never execute them.

## Uniform format (target for every entry)

Rule: one meaning per field, fixed vocabulary where the game has one, `null` = unknown/not applicable
(no more "N/A", "None", "Not yet documented", "Not listed" mixed in), lists are always arrays, numbers are numbers.

| Field | Format |
|---|---|
| id | kebab-case of the key |
| name | display name; key stays canonical |
| tameable | NEW boolean (drives sequestering) |
| tamingMethod | `knockout` · `passive` · `special` · null |
| tamingNotes | free text for the special cases (egg stealing, mission-only, evolution…) — replaces tamingType + specialRequirements |
| preferredKibble | exact ASA item name or null |
| favoriteFood | exact item name or null |
| category | movement class: `land` · `flyer` · `water` · `amphibious` (role lives in roles) |
| roles | replaces badgeCategories; fixed list: combat, boss, tank, support, scout, transport, harvesting, utility, pet |
| gathers | replaces gatheringResources; exact item names (Metal, Stone, Wood, Thatch, Berries, Fiber, Crystal, Obsidian, Chitin, Keratin, Oil, Silica Pearls, Black Pearl, Cementing Paste, Organic Polymer, Hide, Raw Meat, Raw Fish Meat…) |
| diet | `carnivore` · `herbivore` · `omnivore` · `piscivore` · `carrion` · `flexible` · `minerals` · null |
| temperament | wiki's word (Aggressive, Territorial, Passive, Skittish, Short-Tempered, Docile, Patient…) |
| sizeClass | `tiny` · `small` · `medium` · `large` · `massive` · `titan` |
| saddle | `{ item: string\|null, level: int\|null, type: 'saddle'\|'platform'\|'tek'\|'none'\|'shoulder' }` (replaces saddleType/saddleLevel) |
| baseStats / statScaling | ASA numbers from ASB only; add `statScalingTamed`, `tamingAdd`, `tamingMult` |
| breeding | `{ method: 'egg'\|'gestation'\|null, eggTempMin, eggTempMax, incubationSeconds, gestationSeconds, maturationSeconds, matingCooldownMin, matingCooldownMax }` — numbers in seconds/°C from ASB; drop invented fields (mutationChance, breedingDifficulty) |
| temperatureRange | removed (was confused with egg temp) — egg temps live in breeding |
| spawnMaps | fixed list of official ASA map names |
| canCarry / carriedBy / immobilizedBy / canDamage | exact names from the wiki |
| specialAbilities / attackTypes / uniqueMechanics / buffAuras / debuffAbilities | short phrases from the wiki page, no invented flavour |
| source | `{ kind: 'base'\|'dlc'\|'mod'\|'event', name: string }` |
| mod | NEW `{ name, curseforgeId }` for mod creatures |
| dossierText | wiki dossier text or null |
| opinion fields | kept as-is + `opinionChecked: false` |
| audit | `{ checkedAt, sources: [...], changed: [...], disputed: [...] }` per species |

## Early findings (Argentavis, 2026-12-22)
- stamina 750 = ASE value; ASA is 400.
- breeding says "gestation 1h55m" — Argy lays eggs (incubation 2h56m27s); maturation 1d20h vs real 2d6h27m.
- temperatureRange 5–35 vs egg temp 12–13.5 °C.
- mutationChance 7.31 — no such per-species value exists in ASB or the wiki; invented.

## Counts at start
554 species · 171 marked untameable · 70 mod creatures (S-Dinos, Astraeos Mythological, Moro's, ARK Additions) ·
452 matched a wiki page by name; 102 need name mapping (Aberrant → base page, S- → mod data, some may not exist).

## Astral + Lightning (2026-12-22)
Casper: Astral = Astraeos alpha-style variants; Lightning = Astraeos corrupted-style. All 13 Astral + 17 Lightning entries are
already untameable in the DB → sequester with the alphas/corrupted. Name check vs ASB: ASB has Lightning Triceratops (missing
from TekOS); TekOS has Lightning Deathworm, Lightning Fire Wyvern, Astral Pulmonoscorpius Monarch that ASB lacks → verify on wiki.

## Decisions (Casper, 2026-12-22)
- **Drop the 1–10 `ratings`** (combat/transport/speed/survivability). Replace with Dododex's yes/no categories, read per creature
  in the cloud browser: Battle Creatures, Gatherers, Pack Mules, Fast Creatures, Early Game, Midgame, Endgame, Quick & Easy Taming,
  Shoulder Mounts, Platform Saddle, Tek Saddle, Multi-Passenger, Rideable While Wielding Weapon → new field `dododexTags: string[]`.
  difficultyRating / beginnerFriendly / endGameViable come from Early/Mid/Endgame + Quick & Easy Taming.
- **Keep** pvpMeta, maintenanceLevel, resourceInvestment, rarityRating — flagged `opinionChecked: false` for Casper's YouTube pass.
- bossFightCapable: no Dododex equivalent ("Bosses" = the bosses themselves) — keep, flagged unchecked.
- Mods: Loaded Crysis cluster confirmed running **S-Dino Variants** and **Moro's Indomitable Duo** (Moro Rex/Raptor real).
  S-Dino Fantastic Tames, Astraeos Mythological, ARK Additions unconfirmed — Casper to check on Xbox; keep, check last.

## Mod sources corrected (2026-12-22)
Casper: server runs S-Dino Variants, S-Dino Fantastic Tames, Astraeos Mythological, Moro's Indomitable Duo. ARK Additions creatures
were mostly added to ASA proper. Wiki confirms NONE of the DB's "ARK Additions" entries are mod creatures:
- Deinotherium, Helicoprion → base ASA (/Game/ASA/...).
- Mantis Shrimp, Monodon, Qarmoutus, Takifugu, Tiktaalik → official **Aquatica** DLC.
- Pygocentrus → Aquatica **boss** → Wild & Bosses.
- **CORRECTION (same day):** Cyclops, Minotaurus, Seahorse in the DB ARE the Astraeos Mythological mod creatures — ASB's mod file
  (Obelisk 1122696-AstraeosCreatures.json) has Cyclops, Minotaur, Seahorse (/AstraeosCreatures/...), all knockout-tameable.
  The wiki's "Cyclops"→Thodes redirect and Aquatica "Seahorse" page are DIFFERENT creatures with the same name; don't merge.
  DB Seahorse says Passive but ASB says knockout → dispute. Aquatica Seahorse (official) is not in the DB yet.
- ASB mod value files live at https://raw.githubusercontent.com/arkutils/Obelisk/master/data/asb/<file> (not the ASB repo).

## Tameable rule (Casper, 2026-12-22)
"Tameable" for TekOS = a player can OWN it (goes in the vault). Includes: normal tames, egg-raised (wyverns, drakes),
claimed/birthed babies (Gigantoraptor, Rhyniognatha), boss rewards (Gigadesmodus, Drathorak), built/crafted (SIR-5rM8, Exo-mek),
evolved (Solwyn, Malwyn), recruited (Thrall), and **Fish Basket critters** (Coelacanth, Piranha, Sabertooth Salmon, Trilobite,
Leech, Tiktaalik) — Casper: "put them in the vault". Drakeling = tameable (DB wrong).
Exact-page wiki check: 232 decided, 215 agree. 322 undecided (variants without own page) → ASB taming data + family page.

## Step 3 done (2026-12-22): tameable settled + sequestered
- Verdicts with evidence: `.claude/audit/tameable.json` — 345 tame · 32 other (egg/claimed/built/reward) · 11 basket · 146 wild · 20 ask.
- Applied to `data/species.json` (`tameable`, `obtain`, `obtainNote`); Drakeling → Passive, basket critters → "Fish Basket".
- Split: vault 408 (`static/species-database.js`, 1.5 MB) · wild 146 (`static/wild-creatures.js`, 0.4 MB); loaded on demand.
- **Ask Casper** (kept in the vault until ruled): Forest Titan, Polar Bear, Parakeet Fish School, Scrap/Chalk/Ice Golem, Brain Slug,
  Giant Tortoise, Glowbug, Skeletal Brontosaurus/Carnotaurus/Raptor/Rex/Stegosaurus/Triceratops, X-Spinosaurus,
  Experimental Giganotosaurus, Macro-Summoner, Bone Fire Wyvern, Gargoyle.

## Step 4a done (2026-12-22): numbers
Base stats, per-level gains (wild + tamed), torpor, movement speeds (cm/s, `speedsCmPerSec` replaces made-up `speeds`) and breeding
(`breeding.method/eggTempMin/eggTempMax/incubationSeconds/gestationSeconds/maturationSeconds/matingCooldownMin/Max` — replaces the
invented text values, mutationChance, breedingDifficulty; `temperatureRange` removed) now come from ASB's MAIN blueprint per creature
(mission/STA/summoned/outpost/taming-copy blueprints skipped — they carry placeholder stats like 160 HP) and the wiki's ASA
`{{CreatureStats}}` table. Melee base damage = wiki `damage1` only.
Result: 197 both sources agree · 219 ASB only · 45 wiki only · 69 no source (left as-is) · **24 disputes (left unchanged)**.
Base stats changed on 447/554 creatures. Per-species detail: `.claude/audit/numbers.json`; `entry.audit.numbers` in data/species.json.
Disputes: Achatina weight · Rhyniognatha HP/food · Cat torpor · Oasisaur torpor · Cosmo oxygen/melee · SIR-5rM8 · Ferox (form?) ·
Ice/Forest/Desert/King Titan torpor/HP · Voidwyrm HP/stamina · Pyromane weight/melee · Deinosuchus/Xiphactinus/Helicoprion oxygen ·
Seahorse (wiki = Aquatica creature, ASB = mod creature → use ASB) · Alpha Basilisk weight · Malwyn · Gloon torpor ·
Gigadesmodus · Cryolophosaurus · Umbra + Lumina HP/level (parked item) → tie-break with Dododex next.
Mod creatures' melee BASE (no wiki page) still unchecked. Audit scripts kept in `scripts/audit/` (read downloads as data only).

## Casper's rulings on the 20 "ask" creatures (2026-12-22)
- Titans (Forest, Ice, Desert) → **wild**: tameable but not keepable — they starve soon after taming.
- Scrap / Chalk / Ice Golem → **vault** (Rock Elemental variants; ASB confirms knockout tames).
- Skeletal Bronto/Carno/Raptor/Rex/Stego/Trike → **vault**: tameable during Fear Evolved, which returns every year.
- **Removed** (not real/separate creatures — "some are just attacks from other creatures"): Brain Slug, Glowbug, Giant Tortoise,
  Parakeet Fish School, Polar Bear; Gargoyle (a disguise — Yi Ling / golem spawn as a gargoyle in Lost Colony). Backup of the
  removed entries: `.claude/audit/removed-species.json`.
- Bone Fire Wyvern → wild (wiki: Fear Evolved skeletal Alpha Fire Wyvern, not tameable). Experimental Giganotosaurus,
  Macro-Summoner → wild (Casper).
- **X-Spinosaurus still `ask`**: Casper said not tameable, but ASB's main X-Spino blueprint (Genesis 1 BiomeVariants) has the
  knockout-tame flag like every other X-creature → asked Casper to confirm.
Now 548 species: vault 396 · wild 152.

- X-Spinosaurus → **vault** (Dododex: Spino page at /taming/spinosaur has an X-Spino knockout variant; ASB agrees). No `ask` left.

## Number disputes — Dododex tie-break (2026-12-22, dododex.com/stats = level-1 base stats only)
Resolved: Rhyniognatha food 1840 (=wiki) · Pyromane weight 300 (=ASB) · Malwyn torpor 2450 (=ASB) · Cat torpor 75 (=ASB) ·
Ferox 55/100/450/55/30 (=wiki, small form) · Voidwyrm HP 1575 (=ASB) + stamina 315 (=wiki) · Deinosuchus/Xiphactinus/Helicoprion
have no oxygen stat (=ASB) · Seahorse → ASB mod values (wiki page is the Aquatica creature).
Still open (Dododex /stats can't settle per-level gains; check each creature's Dododex stat calculator or in-game):
Achatina weight (ASB 60 · wiki 150 · Dododex 600!) · per-level: Rhyniognatha HP, Oasisaur torpor, Cosmo oxy/melee, Pyromane melee,
Malwyn HP/melee, Gloon torpor, Gigadesmodus HP/stamina, Cryolophosaurus HP/stamina/melee, Umbra + Lumina HP (parked) ·
not on Dododex: SIR-5rM8, Titans, King Titan, Alpha Basilisk.

- Casper 2026-12-22: per-level disputes for Rhyniognatha, Oasisaur, Cosmo, Pyromane, Malwyn, Gloon, Gigadesmodus, Cryolophosaurus → ASB values (wiki tables use template defaults/typos), no flag in the data. Achatina weight 600 (wiki ASA table + Dododex). Umbra/Lumina stay parked.

- SIR-5rM8 dropped (Casper: crafted and always the same level — nothing to track). Backup in removed-species.json.
  **Other crafted tames stay** (Mek, Mega Mek, Enforcer, Exo-Mek, Scout…): their level depends on the blueprint they're crafted from, so each one is different.

## Step 4b done (2026-12-22): facts from the wiki
`scripts/audit/facts.py`: page infobox first (ASA-era creatures), then wiki game data (Data:Dv/Info + Data:Dv/Game).
Fields: tamingMethod (normal tames only), preferredKibble, favoriteFood, **equipment** (all wearables, e.g. hats, Drakeling Weapon),
**saddle** `{items:[…saddles only], level:null}`, rideable, riderWeapons, shoulderPet, diet (fixed list), temperament, eggs,
harvests (wiki game data), canDamage, colorRegionNames. 360 creatures sourced (277 page, 83 game data), 187 no wiki data (mods,
Aberrant/variants without pages) — left as they were. 116 placeholder strings ("N/A", "None", "Not listed", "Not yet documented")
blanked to null. Next: maps + Dododex tags from Dododex category pages; saddle levels from the wiki saddle item pages.

## Step 4c done (2026-12-22): maps
Source: the wiki's game spawn tables `Data:Spawn Map/<map>[/ASA]` (ASA versions for Island, Center, Scorched, Ragnarok, Valguero,
Aberration, Extinction, Genesis 1 (+Ocean), Astraeos; ASE-era tables for Crystal Isles, Fjordur (+regions), Lost Island, Genesis 2;
Lost Colony + Dragontopia current). `scripts/audit/maps.py`. spawnMaps replaced on ~295 creatures (Argentavis 7 → 14 maps, matches
Dododex). Creatures with no spawn entry (crafted, mods, egg/boss-reward, Aberrant variants not in ASA spawn tables) keep their old
list — `audit.maps.source = null`.
**Missing from the database** (spawn on official maps, no entry): Concavenator, Aberrant Concavenator, Palaeoctopus, Yeti,
Corrupted creatures (Rex, Raptor, Dilo, Stego, Ptera, Trike, Carno, Chalico, Spino, Giga, Para, Arthro, Rock Drake…), X-Archelon,
X-Helicoprion, X-Xiphactinus, Reaper Queen, Surface Reaper King, Lightning Triceratops, Stone Juggernaut, Thrall Marauder,
Rhyniognatha Drone, Giant Worker Bee, Diseased Leech, Skeleton Warden, Pirate Fleet Admiral Trireme, Stag → Casper to decide.

## Missing creatures added (Casper, 2026-12-22) — `scripts/audit/add_missing.py`
- **Vault:** Concavenator, Aberrant Concavenator, X-Concavenator, Palaeoctopus, X-Archelon, X-Helicoprion, X-Xiphactinus.
  Saddle levels from the wiki item pages: Conca 67, Palaeoctopus 65, Archelon 45, Helicoprion 91, Xiphactinus 55.
- **X-Concavenator is `obtain: ask`:** ASB has both tame flags off on its blueprint (base + Aberrant have it on) → confirm in-game.
- **Wild & Bosses:** Reaper Queen, Surface Reaper King (only the King can be owned, by impregnation).
- **Not adding (Casper):** Corrupted creatures, Lightning Triceratops, Giant Worker Bee, Diseased Leech, Rhyniognatha Drone, Pirate Fleet
  Admiral Trireme, Stag. Also left out as untameable: Yeti, Stone Juggernaut, Skeleton Warden.
- **Thrall Marauder:** not tameable in the wild; outpost vaults give a RANDOM Thrall type (wiki) → covered by the existing `Thrall` entry unless Casper wants types split.
- **Still missing, awaiting Casper:** X-Acrocanthosaurus, X-Cryolophosaurus, X-Deinosuchus (Genesis 1 + Dragontopia, ASB tame flags on); Alpha Palaeoctopus (wild).
- **Update (Casper, later 2026-12-22):** Diseased Leech, Polar Bear and Yeti WILL be added after all. Live list: `.claude/plans/missing-creatures.md`.

## Step 5 done (2026-12-22): saddles, taming, carry, abilities, movement, roles, stat gaps
Script `scripts/audit/fill_facts_2026_12_22.py` (inputs: wiki pages + saddle item pages + Data:Dv, ASB + mod files, Dododex tables saved in `.claude/audit/`).
- Saddle levels: wiki item pages; 55 pages state the level twice, all agree. Invented saddles removed (Direwolf, Troodon, Hyaenodon...).
- Knockout/passive: game files, 14 corrected. Yi Ling + Palaeoctopus stay knockout (wiki + game files; Dododex says passive).
- Carry: Dododex ASA tables. Abilities: wiki AttackInfo names + passive headings. Roles: wiki Roles section mapped to the fixed list, plus Dododex tags.
- Versions with no page (Aberrant, S-, X-, R-, Tek...) copy the normal creature: `audit.fill.sameAsNormal`.
- Stats: all ASB + mod files unchanged since the last pass; 17 base melee values filled from the wiki's per-variant tables (HP had to match).
- Gaps: `.claude/plans/find-out-later.md` (made by `scripts/audit/write_find_later.py`).

## Dossier rewrite — rules agreed with Casper 2026-12-23 (NOT started; wait for his go)
- All in Helena's voice (first-person field naturalist), laid out like the vanilla dossiers: facts on top (species name, time period, diet, temperament, taming), then **Wild** and **Domesticated**. Our own words, never the game's text.
- Must cover diet, how it's tamed, and every special ability (example: Snow Owl heals, thermal vision, dive bomb). Every fact checked against data/species.json + wiki; unknown = left out and added to find-out-later.md.
- ~220 regular creatures get a full dossier; 13 Thrall types share one plus a line each; 174 variants (S-, Aberrant, X-, R-, Tek, Skeletal, Zombie) get a short one about what's different; untameable ones get Wild only; one short entry shared per Corrupted / Lightning group.
- Start with The Island in batches. Show him the first batch before anything goes live.
- Also agreed: replace Size Class on the card with the drag weight number (off when unknown); remove the rarity tag; habitat from the spawn tables, checked by hand.
- His ability checklist (Sheet, 3 tabs, his marks in "Your check" / "Your notes"): https://claude.ai/artifact/641w5gzmpaEiANyheCpby9 . Read his marks before writing each batch. Built by scripts/audit/abilities_sheet.py.
