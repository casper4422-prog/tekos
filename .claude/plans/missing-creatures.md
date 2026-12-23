# Missing creatures tracker (started 2026-12-22)

Working map by map with Casper. **BUILT AND PUSHED 2026-12-22** (`scripts/audit/build_2026_12_22_a.py` + `_b.py`, Thrall menu `ThrallTypePicker.svelte`). Kept as the record of rulings. Maps in scope (Loaded Crysis cluster): The Island ✔ ·
Scorched Earth ✔ · The Center ✔ · Aberration ✔ · Extinction ✔ · Ragnarok ✔ · Valguero ✔ · Lost Colony ✔ · Genesis 1 ✔ · Astraeos ✔ · Dragontopia ✔. **All 11 maps checked 2026-12-22.**
Set aside for now: Svartalfheim, Bjarnheim (no confirmed ASA spawn data).

## To add (Casper: "they will need to be added")
| Creature | Found on | Owned? | Notes |
|---|---|---|---|
| Diseased Leech | The Island, The Center, Ragnarok, Valguero, Astraeos, Dragontopia | wild | swamp + swamp cave water. Replaces the earlier "not adding" ruling |
| Polar Bear | The Island, Extinction, Valguero, Lost Colony, Genesis 1, Astraeos | wild | CONFIRMED (Casper + wiki): untameable high-level bear in the Snow Cave / Ice Cave, 800 base HP. Old entry in `removed-species.json` |
| Dire Polar Bear | Ragnarok, Valguero | tame (Casper: yes, separate) | SEPARATE from Polar Bear: white Dire Bear, tameable per wiki + ASB knockout flag |
| Yeti | The Island, The Center, Extinction, Valguero, Astraeos, Dragontopia | wild | ice cave; wiki: untameable |
| Light Bug | Aberration (also Astraeos, Dragontopia, Genesis 1, Ragnarok, Valguero) | wild | = Glowbug, removed earlier; Casper wants it back. Old entry in `removed-species.json` |
| 15 Corrupted creatures (Arthropluera, Carnotaurus, Chalicotherium, Dilophosaur, Giganotosaurus, Paraceratherium, Pteranodon, Raptor, Reaper King, Rex, Rock Drake, Spino, Stegosaurus, Triceratops, Wyvern) | Extinction | wild | Casper reversed the earlier "leave out": untameable → Wild & Bosses |
| 22 Revenants: Bloated, Hulking, Brontosaurus, Carnotaurus, Dilophosaur, Dimorphodon, Direwolf, Iguanodon, Malwyn, Mammoth, Ossidon, Parasaur, Pteranodon, Raptor, Rex, Sabertooth, Spino, Stegosaurus, Therizinosaur, Troodon, Veilwyn, Yutyrannus | Lost Colony | wild | wiki: not tameable in any way → Wild & Bosses by Casper's rule |
| 16 Thralls: Archer, Bounty Hunter, Cavalry Commander, Deadeye, Demolisher, Enforcer, Forgemaster, Gunslinger, Herald, Marauder, Marksman, Piercer, Scattershot, Snarer, Subjugator, Warden | Lost Colony | owned as outpost rewards (type is random); some may be boss-only | Casper: add all 16, even if Archer + Marksman turn out to be the same (wiki gives them one blueprint). Name keys `Thrall <Type>`; mind the clash with the Extinction `Enforcer` |
| X-Acrocanthosaurus, X-Cryolophosaurus, X-Deinosuchus | Genesis 1, Dragontopia | tame | Casper: yes, vault |
| Alpha Palaeoctopus | Genesis 1, Dragontopia | wild | Casper: yes, Wild & Bosses |
| Cave Minotaur, Lightning Triceratops, Rhyniognatha Drone, Skeleton Piercer, Skeleton Snarer, Skeleton Warden | Astraeos | wild | untameable (wiki/ASB) → Wild & Bosses by Casper's rule; Drone + Lightning Trike confirmed by Casper |
| Stone Juggernaut, Stone Sentinel | Dragontopia | wild | untameable (wiki Stone Construct) → Wild & Bosses by Casper's rule |
| S-Khoron, S-Lumina, S-Umbra, S-Qilin, S-Xeranox, S-Zuffin | Dragontopia | tame | on the official S-Dino list; no numbers in the mod's ASB file yet → leave stats blank until it updates |
| S-Titanoscorpius | every map, near mountains | tame | S-Dino Variants; numbers in Obelisk `912815-SDinoVariants.json`; knockout |

**Rule (Casper): untameable creatures belong on the Wild & Bosses side, not left out.**

## Found, waiting for Casper
- **Moros: DECIDED (Casper):** 4 separate entries: Moro Rex Gen 1, Moro Rex Gen 2, Moro Raptor Gen 1, Moro Raptor Gen 2. Existing two become Gen 1 (keep old names importable).

- **Thralls: DECIDED (Casper, revised):** 16 separate entries, each with its own info, but the Add/Edit species list shows just "Thrall"; picking it opens
  a "Type" picker (after gender) with a "Not sure" option = the existing generic `Thrall` entry. Still to confirm: which types can be owned.

## Fixes to existing entries (not done yet)
- Remove The Island from: Mantis Shrimp, Monodon, Qarmoutus, Tiktaalik, Takifugu, Pygocentrus.
- Broodmother: put The Island back (map pass dropped it; bosses aren't in spawn tables). Check The Center too.
- Add The Island to: S-Rhyniognatha, S-Maewing, S-Andrewsarchus, Cyclops, Minotaurus, Seahorse.
- S-Pyromane, S-Dreadmare: no maps listed. S-Pyromane says Knockout; mod page says it tames like the normal one (Passive).

## Mod rules (CurseForge pages, read 2026-12-22). Go by the official creature list; described-but-unlisted = leave out
- **S-Dino Variants (912815)** and **Fantastic Tames (1177331):** 10% chance to replace the normal version, so S- maps = normal version's maps.
  **Own spawn areas are IN ADDITION to the 10% replacement (Casper).** 50%: S-Giganotosaurus, S-Unicorn, S-Carcharodontosaurus. Own spawn areas: S-Fenrir snow · S-Maewing jungle · S-Andrewsarchus + S-Ceratosaurus grassland ·
  S-Megalodon ocean · S-Titanoscorpius mountains. Leave out S-Dunkleosteus + S-Mammoth (not on the official list).
- **Astraeos Mythological (1122696):** any map. Minotaurus grassland · Seahorse ocean · Cyclops Giga spawns. All knockout, breedable.
- **Moro's Indomitable Duo (928824):** both spawn everywhere on all maps by default (admin can change).

## Per-map results (`scripts/audit/map_check.py "<wiki table>" "<map name>"`, read-only)
- **The Island** (table 2026-10-01): 163 creatures incl. mods; 4 missing (top table).
- **Scorched Earth** (table 2026-12-14): 98 incl. mods (74 game + 22 S- + 2 Moro); 1 missing: S-Titanoscorpius. "FireLion" in the table = Pyromane's
  internal name, not a new creature. No grassland/ocean/snow/jungle/Giga spawn areas → no Minotaurus, Seahorse, Cyclops, S-Fenrir, S-Maewing,
  S-Andrewsarchus. S-Ceratosaurus DOES spawn there via the 10% (Casper).
  Fixes: add Scorched Earth to S-Ceratosaurus, S-Ankylo, S-Araneo, S-Daeodon, S-Deinosuchus, S-Doedicurus, S-Dreadmare, S-Megalosaurus, S-Pyromane, S-Queen Bee,
  S-Rex, S-Thylacoleo, S-Yutyrannus. REMOVE Scorched Earth from Iceworm Queen (Casper: absolutely).
- **The Center** (table 2026-12-14): 171 incl. mods (131 game + 40 mod); missing: Diseased Leech, Yeti, S-Titanoscorpius.
  Casper: ASSUME they spawn: S-Fenrir, S-Maewing, S-Andrewsarchus, Minotaurus (this map's snow/jungle/grassland areas have different names than the mod pages use).
  Fixes: add The Center to S-Pyromane, S-Dreadmare, Seahorse, Cyclops (+ S-Maewing, S-Andrewsarchus, Minotaurus) and Broodmother (boss; wiki).
  Remove The Center from Mantis Shrimp, Monodon, Qarmoutus, Tiktaalik, Takifugu, Pygocentrus. Leave S-Unicorn, S-Griffin, S-Ossidon listed (assumed).
- **Aberration** (table 2026-11-07): 88 incl. mods (73 game + 13 S- + both Moros). Missing: Light Bug
  (= Glowbug). S-Titanoscorpius left off (no mountain area here). **S- versions DO replace Aberrants (Casper)**, so these 9 spawn here too (S-Ankylo, S-Araneo, S-Dire Bear, S-Doedicurus, S-Fasolasuchus, S-Megalosaurus, S-Otter, S-Spinosaurus, S-Triceratops).
  Fixes: add Aberration to S-Pyromane, S-Queen Bee. S- listed here with no normal/Aberrant version spawning: S-Allosaurus, S-Basilosaurus, S-Daeodon,
  S-Rex, S-Therizinosaurus, S-Thylacoleo, S-Acrocanthosaurus, S-Argentavis, S-Direwolf → probably remove.
  **20 Aberrant entries have no source** (not in ASB or any spawn table checked, Genesis 2's ASE table included). Casper: KEEP the data but HIDE it from the public
  (he thinks they come with a later map). Build: new `obtain: 'hidden'` that build-species-files.mjs leaves out of both public files + import list; no saved-tame check needed (only Casper's own test data): Allosaurus, Archaeopteryx, Argentavis,
  Basilosaurus, Daeodon, Dilophosaur, Gallimimus, Kaprosuchus, Megalodon, Megatherium, Mesopithecus, Microraptor, Pachyrhinosaurus, Pelagornis,
  Phiomia, Plesiosaur, Pteranodon, Troodon, Woolly Rhino, Yutyrannus.
- **Extinction** (table 2026-12-14): 175 incl. mods (140 game + 35 mod). Missing: Polar Bear, Yeti, S-Titanoscorpius + 15 Corrupted creatures
  (Arthropluera, Carnotaurus, Chalicotherium, Dilophosaur, Giganotosaurus, Paraceratherium, Pteranodon, Raptor, Reaper King, Rex, Rock Drake, Spino,
  Stegosaurus, Triceratops, Wyvern): now going into Wild & Bosses (Casper). Assumed to spawn: S-Fenrir (snow areas named differently here).
  Fixes: add Extinction to Minotaurus and S-Allosaurus, S-Andrewsarchus, S-Ankylo, S-Araneo, S-Cat, S-Ceratosaurus, S-Daeodon, S-Deinosuchus, S-Dire Bear,
  S-Doedicurus, S-Dreadmare, S-Fenrir, S-Giganotosaurus, S-Hesperornis, S-Mantis, S-Megalosaurus, S-Otter, S-Queen Bee, S-Rex, S-Spinosaurus,
  S-Therizinosaurus, S-Thylacoleo, S-Triceratops. Remove Extinction from S-Fasolasuchus (normal one doesn't spawn here).
- **Ragnarok** (table 2026-12-14): 203 incl. mods (153 game + 50 mod). Missing: Dire Polar Bear, Diseased Leech, Light Bug, S-Titanoscorpius.
  Assumed to spawn (area names differ): S-Fenrir, S-Maewing, S-Andrewsarchus, Minotaurus, Seahorse.
  Fixes: add Ragnarok to Cyclops, Minotaurus, Seahorse, S-Andrewsarchus, S-Dreadmare, S-Maewing, S-Pyromane, S-Rhyniognatha, S-Shinehorn.
  Remove Ragnarok from Mantis Shrimp, Monodon, Qarmoutus, Tiktaalik, Takifugu, Pygocentrus, S-Ossidon (normal one doesn't spawn here).
- **Valguero** (table 2026-12-14): 239 incl. mods (191 game + 48 mod). Missing: Dire Polar Bear, Diseased Leech, Light Bug, Polar Bear, Yeti,
  S-Titanoscorpius (nothing new). Table's "Chalk/Ice Elemental" = TekOS's Chalk Golem / Ice Golem.
  Assumed to spawn: S-Fenrir, S-Maewing, S-Andrewsarchus, Minotaurus.
  Fixes: add Valguero to Cyclops, Minotaurus, Seahorse, Ice Golem, S-Andrewsarchus, S-Deinonychus, S-Dreadmare, S-Helicoprion, S-Maewing, S-Pyromane,
  S-Rhyniognatha, S-Rock Drake. Ice Golem also spawns on Dragontopia + Genesis 1. Remove Valguero from S-Fasolasuchus, S-Griffin, S-Megalosaurus,
  S-Ossidon, S-Lightning Wyvern, S-Poison Wyvern (normal ones don't spawn here).
- **Lost Colony** (table 2026-12-14): 166 incl. mods (135 game + 31 mod). Missing: 22 Revenants, 3 Thrall types, Polar Bear, S-Titanoscorpius.
  Table's "Stag" = Megaloceros. No grassland/jungle/ocean/Giga areas → no Minotaurus, Seahorse, Cyclops, S-Maewing, S-Andrewsarchus. S-Fenrir assumed (snow valley).
  Fixes: add Lost Colony to S-Allosaurus, S-Ankylo, S-Araneo, S-Ceratosaurus, S-Daeodon, S-Dire Bear, S-Doedicurus, S-Dreadmare, S-Fenrir, S-Managarmr,
  S-Megalosaurus, S-Otter, S-Queen Bee, S-Rex, S-Snow Owl, S-Spinosaurus, S-Therizinosaurus, S-Thylacoleo, S-Triceratops, S-Yutyrannus.
- **Genesis 1** (land + ocean tables; ocean 2026-08-28): 214 incl. mods (183 game + 31 mod). Missing: X-Acrocanthosaurus, X-Cryolophosaurus, X-Deinosuchus,
  Alpha Palaeoctopus, Light Bug, Polar Bear, Parakeet Fish School, Pirate Sloop, Pirate Brigantine, Pirate Fleet Admiral Brigantine, S-Titanoscorpius.
  Casper: pirate ships + Parakeet Fish School STAY OUT. **S- versions replace X- too**, so also S-Basilosaurus, S-Deinosuchus, S-Helicoprion,
  S-Mosasaurus, S-Spinosaurus (total 219; add the map to those too). Assumed: S-Maewing, S-Megalodon, Seahorse (area names differ).
  Fixes: add Genesis Part 1 to Seahorse, S-Allosaurus, S-Ankylo, S-Araneo, S-Ceratosaurus, S-Daeodon, S-Dire Bear, S-Doedicurus, S-Hesperornis, S-Maewing,
  S-Megalodon, S-Megalosaurus, S-Megaraptor, S-Otter, S-Plesiosaur, S-Pyromane, S-Queen Bee, S-Rex, S-Shinehorn, S-Therizinosaurus, S-Thylacoleo,
  S-Triceratops, S-Yutyrannus. Remove from S-Fasolasuchus, S-Snow Owl (normal ones don't spawn here).
- **Astraeos** (table 2026-12-14): 293 incl. mods (239 game + 54 mod; 2 pirate ships left out). Missing: Light Bug, Diseased Leech, Polar Bear, Yeti,
  S-Titanoscorpius + the 6 Astraeos wild ones above. "Pulmonoscorpius Queen" = TekOS's Pulmonoscorpius Monarch (female; wiki). Keep Cave Minotaur (wild)
  separate from Minotaurus (mod tame). Assumed: S-Fenrir, S-Maewing, S-Andrewsarchus, Minotaurus, Seahorse.
  Fixes: add Astraeos to every S- that spawns here and doesn't list it (run map_check for the list).
- **Dragontopia** (table 2026-12-16): 284 incl. mods (232 game + 49 S- + Cyclops + both Moros). Missing: Stone Juggernaut, Stone Sentinel, 6 Dragontopia S-,
  X-Acrocanthosaurus, X-Cryolophosaurus, X-Deinosuchus, Alpha Palaeoctopus, Light Bug, Diseased Leech, Yeti, S-Titanoscorpius.
  No grassland/jungle/snow/ocean area names → no Minotaurus, Seahorse, S-Fenrir, S-Maewing, S-Andrewsarchus. Fixes: 44 mod creatures need Dragontopia added
  (only S-Gargantar lists it; run map_check). Check: Alpha Ice/Lightning/Poison Wyvern are listed here but not in the table.

## Add list after the maps: 77 (see BUILD TOTALS at the end)
11 tames (S-Titanoscorpius, 6 Dragontopia S-, 3 X-, Dire Polar Bear) · 16 Thralls · 50 wild (15 Corrupted, 22 Revenants, 6 Astraeos, 2 Stone, Alpha Palaeoctopus,
Diseased Leech, Light Bug, Polar Bear, Yeti). Next (Casper decides): build the adds + map fixes, then the non-spawning check (crafted/event/boss reward/mod) vs ASB.

## Non-spawning check (2026-12-22, `scripts/audit/full_check.py` = ASB ASA + mod files; plus wiki Category:Creatures). ALL RULED BY CASPER
1. **Mega Mek: NO.** Only exists during the King Titan fight.
2. **Aquatica: NEVER INCLUDE.** Remove Mantis Shrimp, Monodon, Qarmoutus, Tiktaalik, Takifugu, Pygocentrus entirely (back up to `removed-species.json`).
   Replaces the per-map "remove from..." fixes for those six.
3. **Zombie Fire/Lightning/Poison Wyvern → vault** (Casper owns them). Can't be bred, CAN be cloned. obtain: other (claimed after the Dodo Wyvern).
4. **Add to Wild & Bosses (50):** 22 ghosts (Anglerfish, Ankylosaurus, Argentavis, Autumn/Spring/Summer/Winter Drakeling, Bloodstalker, Burrowbuck, Cat, Ceratosaurus,
   Deinonychus, Gargantar, Gigantoraptor, Megalodon, Megaraptor, Otter, Spino, Therizinosaur, Tidepup, Veilwyn, Yi Ling) · 5 holiday (Abominable Snowman,
   Santa's Big Helper, Jerboa Elf, Pegomastax Grouch, Flovis) · 17 Lost creatures (Carnotaurus, Ceratosaurus, Cryolophosaurus, Desmodus, Dire Bear, Malwyn, Megatherium,
   Ossidon, Pulmonoscorpius, Raptor, Rex, Sabertooth, Spino, Therizinosaur, Thylacoleo, Woolly Rhino, Yutyrannus) · Corrupted Dimorphodon, Enraged Corrupted Rex,
   Enraged Corrupted Triceratops, Subterranean Reaper King, Elemental Reaper King, S-Reaper Queen.
- Leave out: Genesis mission copies (Brute, Malfunctioned Tek, VR, Golden Striped), boss Alpha/Beta/Gamma tiers, tentacles, pirates/ships, skins (Love Bird, Pirate Dodo...).
- Later with Genesis 2: R-Acrocanthosaurus, R-Cryolophosaurus, R-Deinotherium, R-Helicoprion. Aberrant Deinosuchus and Scorched Acrocanthosaurus are from other mods (Casper 2026-12-23): not added.

## BUILD TOTALS: add 129 (13 tames incl. 2 Moro Gen 2 · 16 Thralls · 100 wild) · move 3 to vault · remove 6 · hide 20 · fix maps · Thrall type picker

## Build notes (2026-12-22)
- Now 679 entries: vault 407 · Wild & Bosses 252 · hidden 20. Re-running map_check on all 11 maps shows nothing missing.
- Thralls: 13 types in the menu. Bounty Hunter, Cavalry Commander, Forgemaster are outpost bosses per the wiki's file names → Wild & Bosses, not in the menu.
- "Not sure" = the general `Thrall` entry. All owned Thrall types share the wiki's single Thrall stat table.
- No stats published yet: 6 Dragontopia S-, Bloated/Hulking Revenant, 6 newest ghosts, holiday creatures, Stone Juggernaut/Sentinel, 3 Thrall bosses.
- S- creatures whose normal/Aberrant version doesn't spawn on Aberration were taken off it (S-Allosaurus, S-Basilosaurus, S-Daeodon, S-Rex, S-Therizinosaurus,
  S-Thylacoleo, S-Acrocanthosaurus, S-Argentavis, S-Direwolf).
