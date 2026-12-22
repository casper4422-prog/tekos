# ARK: Survival Ascended — Game Knowledge Base

Comprehensive ASA knowledge for use building TekOS features.

## What ASA Is

ARK: Survival Ascended is a full Unreal Engine 5 remaster of ARK: Survival Evolved (ASE). ASE is defunct. ASA launched October 2023 on Steam. Key UE5 features: Nanite, Lumen, RTXDI, FluidNinja dynamic water, threaded networking.

## Creature Count (as of May 2026)

- 245 unique species
- 482 variants (Aberrant, Alpha, Brute, Corrupted, X-, R-, Tek, etc.)
- 727 total creatures

## Creature Classifications

- **By biology:** Dinosaurs, Mammals, Birds, Reptiles, Fish, Amphibians, Invertebrates, Synapsids, Fantasy Creatures
- **By habitat:** Terrestrial, Aerial, Aquatic
- **By diet:** Carnivore, Herbivore, Omnivore, Piscivore, Sanguinivore, Bottom Feeder, Carrion-Feeder, Coprophagic, Flame Eater, Sweet Tooth
- **Variant types:** Aberrant, Alpha, Brute, Corrupted, Enraged, Event, Fantasy, Mechanical, Tek, Titan, VR, X-Creature, R-Creature

## Stat System — Core Formula

```
V = (B × (1 + Lw × Iw × IwM) × TBHM × (1 + IB × 0.2 × IBM) + Ta × TaM) × (1 + TE × Tm × TmM) × (1 + Ld × Id × IdM)
```

Variables per species per stat:
- B = Base value
- Iw = Increase per wild level (% of B)
- Id = Increase per domesticated level (% of post-tame value)
- Ta = Additive taming bonus
- Tm = Multiplicative taming bonus
- TE = Taming Effectiveness %
- IB = Imprinting bonus (bred creatures only)
- TBHM = Tamed Base Health Multiplier (usually 1.0, some species 0.85–0.96)

Global server health multipliers: TaM=0.14, TmM=0.44, IdM=0.2
Global server melee multipliers: TaM=0.14, TmM=0.44, IdM=0.17, IwM=1.0

Key notes:
- Imprinting affects all stats EXCEPT stamina and oxygen (does affect torpor)
- Movement Speed stat removed from official ASA servers
- Giganotosaurus has unusual Ta of -63,000 (health debuff mechanic)

## Mutations (ASA-Specific Changes from ASE)

- Each mutation adds 2 MUTATED levels to a stat (not wild levels like ASE)
- Mutations now tracked separately from base stat points — can be inherited independently
- Mutation counter cap: combined M+P counter ≥ 20 on source parent = 0% mutation chance
- Mutation cap in ASA: 255 MUTATED levels (vs. 255 wild levels in ASE)
- Official server level cap: 450 (500 for X- and R-variants)

Mutation probability:
- Both parents <20 mutations: 7.31% chance
- Higher-stat parent ≥20: 3.337% (55% reduction)
- Lower-stat parent ≥20: 4.07% (45% reduction)
- Both ≥20: 0% chance

Three mutation rolls per offspring, each at 2.5% individually.
Color change accompanies every mutation (random region). ~10% chance of dye color (ID >100).
Mutations CANNOT be transferred between creatures.

Matrilineal/Patrilineal counters do NOT show mutations ON the creature — they track ancestry lineage.
- **Casper's explanation (2026-12-22):** the counter always carries over and adds up. A mother with 30 and a father with 30 give a baby with 60 on the counter, but each STAT'S mutation levels come from whichever parent's stat the baby inherited, and they do NOT stack. Example: both parents have 15 mutation levels in Stamina, so the baby gets 15 in Stamina, not 30. Long-bred lines show counters in the hundreds of millions (seen 838,340,352 on an S-Gargantar). That's real, not a glitch. In the tooltip, a stat shown as "52 (18)" means 52 wild points plus 18 mutation levels (9 mutations).
- Casper says there's a lot more to mutations; ask him before building mutation logic on assumptions.
- **Mutation levels are always even** (Casper). One mutation = +2 mutated levels in one stat. An odd number in a MUT column is a typo or misread; the importer flags it.

### Mutation research (2026-12-22, ark.wiki.gg Mutations page + community guides; the wiki says its ASA page is partly carried over from ASE)
- **Rolls:** 3 rolls per baby, 2.5% each. Both parents eligible: ≥1 mutation 7.31%, ≥2 0.184%, 3 0.00156%. Each roll picks a source parent; if that parent's COMBINED counter (M+P) is ≥20, the roll is lost. One parent ≥20 ≈ half the chance; both ≥20 = 0%.
- **Which stat:** a random stat the species can level. The mutation goes on whichever value the baby inherited for that stat, and adds +1 to the counter on the source parent's side (not the side the stat came from).
- **Inheritance:** per stat, 55% stronger / 45% weaker. In ASA the wild AND mutated levels of a stat travel together as a pair (the father's 40w+10m or the mother's 30w+15m, never a mix). Robust/Frail traits (per stat, 3 tiers) and Gigantoraptor feathers shift that 55%; Mutable traits raise the mutation chance (exact % per tier not confirmed).
- **Counters:** baby matrilineal = mother's M+P; baby patrilineal = father's M+P; then +1 per new mutation on its side. That's why long lines reach hundreds of millions.
- **Cap:** ASA caps MUTATED levels at 255 per stat (ASE capped wild+mutated). The wiki advises stopping at 253–254. Official servers also have a creature level cap (wiki: 450 for most, 500 for X-/R-; level-ups stop at 88). Unofficial and singleplayer servers have no cap.
- **Stacking:** standard method is one mutated male + many CLEAN females (counter under 20). Breed, keep a baby (gender-swap if needed) that kept the male's mutations AND gained a new one in the target stat, and swap it in as the male. Only the father's side grows, so the clean females always keep a roll open. Most players run one line per stat and merge lines at the end (vs a combined line). A baby 2 levels above the old male's level, from females at the same level, is a quick sign of a new mutation.
- **Colours:** every mutation also re-rolls one of 6 colour regions to any colour ID (~10% dye IDs >100). It can be invisible (unused region or a near-identical colour). ID 255 = white in ASA.
- **Casper's answers (2026-12-22):**
  - He doesn't think the 20 limit exists in ASA (unsure). TekOS must NOT enforce or warn based on a 20 limit.
  - Stacking style is personal preference; he mutates one line (one stat) at a time and combines at the end. Support both.
  - Mutable trait only raises the chance of a mutation during breeding.
  - Mutagen: he asked whether it's in ASA. Searches only found the ASE Genesis Part 2 version; not confirmed in ASA.
- Still open: Mutable % per tier; what exactly happens at 255.
- **Decided NOT to build (Casper, 2026-12-22):** Discord webhook posts for new mutations (too common, would spam); Breeding Projects generation history.

## Traits System (NEW to ASA — Does Not Exist in ASE)

Traits are passive modifiers on creatures — can be positive or negative.
- Wild creatures spawn with exactly 1 randomized trait
- 3 tiers of rarity: Tier 1 (74%), Tier 2 (22.2%), Tier 3 (3.7%)
- A creature can hold up to 5 traits total
- Traits are NOT inherited through breeding — must use Gene Scanner + Gene Storage tools to extract and apply to offspring
- Gene Scanner/Gene Storage are DLC-restricted tools

Trait categories (40+ total):
- **Combat:** Aggressive, Giantslaying, Kingslaying, Heavy-Hitting, Quick-Hitting
- **Survival:** Athletic, Tenacious, Cold, Warm, Protective
- **Resource:** Bearing/Carrier (weight reduction for item types), Slow Metabolism
- **Movement:** Aquatic/Swimmer, Sprinter, Carefree, Cowardly
- **Breeding:** Robust (better stat inheritance +1.5–3% per tier), Frail (worse inheritance), Mutable (boosts mutation chance +1–2% per tier)
- **Special:** Fast Learner (XP gain), Vampiric, Numb, Frenetic

## Breedable Species (Notable ASA Changes)

New in ASA: Basilisk, Griffin, Karkinos now breedable
Phoenix now breedable with expanded color variants (orange, red, blue, green, pink)

## New Creatures Added to ASA (not in ASE)

Free additions: Acrocanthosaurus, Bison, Ceratosaurus, Cryolophosaurus, Deinosuchus, Dreadnoughtus, Gigantoraptor, Megaraptor, Yi Ling, Shastasaurus, Pyromane, Cosmo, Armadoggo, Oasisaur, Fasolasuchus, Drakeling, Elderclaw

Paid creatures: Armadoggo, Burrowbuck, Cosmo, Drakeling, Dreadmare, Elderclaw, Oasisaur, Pyromane, Sir-5rM8, Tidepup

Wild babies: Can now spawn alongside parents and be claimed in the wild.

## Maps Released in ASA (Timeline)

- The Island — Oct 2023
- Scorched Earth — Apr 2024 (Oasisaur, Fasolasuchus)
- The Center — Jun 2024 (Shastasaurus, Pyromane)
- Aberration — Sep 2024 (Yi Ling, Cosmo)
- Extinction — Dec 2024 (Dreadnoughtus, Armadoggo)
- Astraeos — Feb 2025 (premium partner map, Gloon)
- Ragnarok — Jun 2025 (Bison, Drakeling)
- Valguero — Oct 2025 (Megaraptor, Elderclaw)
- Lost Colony — Dec 2025 (paid DLC, Cryolophosaurus + 13+ Necrocene-period creatures, Ossidon, Aureliax, Gigadesmodus, Gloon)

## Upcoming 2026 Roadmap

- UE 5.7 Upgrade (Late Mar/Apr 2026): ~33% CPU/GPU performance gain + Nintendo Switch 2 port
- Genesis Part 1 Ascended (June 2026): FREE — includes Tidepup (axolotl-like companion), Palaeoctopus (community-voted), Bob's True Tales: Tides of Fortune
- Bob's True Tales: Tides of Fortune (June 2026): Pirate-themed paid expansion, ships/cannons/ocean gameplay
- ARK: World Creator (Q3 2026): In-game creation tools (console + PC)
- ARK: Dragontopia (December 2026): Paid, Pandora-inspired biomes, independent dragon companions
- Fantastic Tames Season 1: Burrowbuck (rideable horned hare), 2 more creatures TBD — $9.99 pack

## Upcoming 2027 Roadmap

- ARK: Atlantis (Q1 2027): Paid aquatic expansion
- Bob's True Tales: Galaxy Wars (Q2 2027): Paid space combat
- Genesis Part 2 Ascended (Q2 2027): FREE
- ARK: Legacy of Santiago Part 1 (Q4 2027): Story prequel to ARK 2, Souls-like combat
- TBD: Fjordur, Crystal Isles, Lost Island (all free, deprioritized)

## TLC Updates Planned (2026–2027)

Araneo, Quetzal, Giga (Giganotosaurus), Theri (Therizinosaurus), Megalo (Megalosaurus)

Araneo TLC (revealed CC 499, first TLC release):
- Now rideable with compact saddle
- Traverses terrain via web-lines (rappels down, ambushes from above)
- Webbing immobilizes prey completely
- Venomous bite tranquilizes for taming
- New resource: Araneo Silk (crafting material for insulation in warm-weather clothing)

## ASA Quality of Life vs ASE

- Movement Speed stat removed from official servers
- GPS, Compass, Transponder Nodes replaced by enhanced map/tracking
- Mutations track independently from base stats
- Wireless electricity, wireless irrigation (reservoir-expandable)
- Wild baby claiming mechanic
- Overhauled minimap with zoom/pan
- Ping system
- Improved dino tracking UI
- New creature-specific items: Bison Milk, Algae Sushi, Cianberry, Magenberry, Verdberry, Hemogoblin Cocktail

## Genesis Part 1 Biomes & Creatures (for reference when it releases June 2026)

5 simulation biomes: Bog, Arctic, Ocean, Volcanic, Lunar
Creatures: Magmasaur, Ferox, Megachelon, Astrocetus, Bloodstalker
Plus X-Creature variants across all biomes
Mission system: Alpha/Beta/Gamma difficulty, rewards Hexagons + XP

## Astraeos variant families (Casper, 2026-12-22)
- **Astral** creatures = Astraeos' take on Alpha creatures (wild, untameable alpha-style variants). ASB names: Astral T-Rex, Astral Mosasaur (TekOS keys: Astral Rex, Astral Mosasaurus).
- **Lightning** creatures = Astraeos' version of Corrupted creatures (hostile, untameable). ASB name "Lightning Spino" = TekOS "Lightning Spinosaurus".
