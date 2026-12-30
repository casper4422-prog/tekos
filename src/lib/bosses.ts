// ASA boss roster with summon requirements — used by the Overseer page and the Discord bot's /boss.
// Never invent counts: see .claude/memory/boss-caps.md.

export type BossKind = 'killable' | 'tame' | 'world' | 'soon';
export type BossTier = 'gamma' | 'beta' | 'alpha';
export type TributeByTier = Partial<Record<BossTier, string[]>>;
export type Boss = {
	id:string;
	name:string;
	map:string;
	difficulties:string[];
	kind:BossKind;
	description:string;
	/** Per-tier tribute item lists, verified against ark.wiki.gg 2026-12-18. Never
	 *  invent counts — see .claude/memory/boss-caps.md. When omitted, falls back to tributeNotes. */
	tribute?: TributeByTier;
	/** Plain-text tribute description for non-tier bosses or bosses without per-tier breakdown yet. */
	tributeNotes?: string;
	/** ASA arena defaults: 10/10. Field tame / world bosses override with sensible values. */
	maxPlayers?: number;
	maxTames?: number;
};

// ASA boss roster verified against ark.wiki.gg (May 2026).
// kind: 'killable' = standard tier kill, 'tame' = field-tame titan, 'world' = roaming/dungeon boss without tier summon, 'soon' = unreleased map teaser
// Standard ASA arena defaults: 10 survivors + 10 tames per attempt.
// Field tames + world bosses use lower caps (smaller field encounters) and the unreleased
// stubs match the standard while we wait for ports to drop.
export const BOSSES: Boss[] = [
	// ─── The Island (Oct 2023) ───
	{ id:'broodmother', name:'Broodmother Lysrix', map:'The Island', kind:'killable', difficulties:['gamma','beta','alpha'],
	  description:'Spawns Araneo swarms. Megatherium is META — gains a massive damage buff vs insects.',
	  maxPlayers:10, maxTames:20,
	  tribute: {
		gamma: ['Player level 30+','Artifact of the Clever ×1','Artifact of the Hunter ×1','Artifact of the Massive ×1'],
		beta:  ['Player level 50+','Artifact of the Clever ×1','Artifact of the Hunter ×1','Artifact of the Massive ×1','Argentavis Talon ×5','Sarcosuchus Skin ×5','Sauropod Vertebra ×5','Titanoboa Venom ×5'],
		alpha: ['Player level 70+','Artifact of the Clever ×1','Artifact of the Hunter ×1','Artifact of the Massive ×1','Argentavis Talon ×10','Sarcosuchus Skin ×10','Sauropod Vertebra ×10','Titanoboa Venom ×10']
	  }
	},
	{ id:'megapithecus', name:'Megapithecus', map:'The Island', kind:'killable', difficulties:['gamma','beta','alpha'],
	  description:'Hurls boulders with AoE damage. Spread out to avoid rock wipes.',
	  maxPlayers:10, maxTames:20,
	  tribute: {
		gamma: ['Player level 45+','Artifact of the Brute ×1','Artifact of the Devourer ×1','Artifact of the Pack ×1'],
		beta:  ['Player level 65+','Artifact of the Brute ×1','Artifact of the Devourer ×1','Artifact of the Pack ×1','Megalania Toxin ×5','Megalodon Tooth ×5','Spinosaurus Sail ×5','Therizino Claws ×5','Thylacoleo Hook-Claw ×5'],
		alpha: ['Player level 85+','Artifact of the Brute ×1','Artifact of the Devourer ×1','Artifact of the Pack ×1','Megalania Toxin ×10','Megalodon Tooth ×10','Spinosaurus Sail ×10','Therizino Claws ×10','Thylacoleo Hook-Claw ×10']
	  }
	},
	{ id:'dragon', name:'Dragon', map:'The Island', kind:'killable', difficulties:['gamma','beta','alpha'],
	  description:'Immune to fire. Therizinosaur is META — fire-resistant and high damage.',
	  maxPlayers:10, maxTames:20,
	  tribute: {
		gamma: ['Player level 55+','Artifact of the Cunning ×1','Artifact of the Immune ×1','Artifact of the Skylord ×1','Artifact of the Strong ×1'],
		beta:  ['Player level 75+','Artifact of the Cunning ×1','Artifact of the Immune ×1','Artifact of the Skylord ×1','Artifact of the Strong ×1','Allosaurus Brain ×5','Basilosaurus Blubber ×5','Giganotosaurus Heart ×1','Tusoteuthis Tentacle ×5','Tyrannosaurus Arm ×5','Yutyrannus Lungs ×5'],
		alpha: ['Player level 100+','Artifact of the Cunning ×1','Artifact of the Immune ×1','Artifact of the Skylord ×1','Artifact of the Strong ×1','Allosaurus Brain ×10','Basilosaurus Blubber ×10','Giganotosaurus Heart ×2','Tusoteuthis Tentacle ×10','Tyrannosaurus Arm ×15','Yutyrannus Lungs ×10']
	  }
	},
	{ id:'overseer', name:'Overseer', map:'The Island', kind:'killable', difficulties:['gamma','beta','alpha'],
	  description:'Final Island boss. Cycles through Broodmother / Megapithecus / Dragon avatars in phases. META: Theri rotation with Daeodon heal-passive.',
	  maxPlayers:10, maxTames:20,
	  tribute: {
		gamma: ['Player level 60+','Gamma Broodmother Trophy ×1','Gamma Megapithecus Trophy ×1','Gamma Dragon Trophy ×1','(not consumed — higher-tier trophies also work)'],
		beta:  ['Player level 80+','Beta Broodmother Trophy ×1','Beta Megapithecus Trophy ×1','Beta Dragon Trophy ×1','Alpha Raptor Claw ×1','Alpha Carnotaurus Arm ×1','Alpha Tyrannosaur Tooth ×1','(not consumed)'],
		alpha: ['Player level 100+','Alpha Broodmother Trophy ×1','Alpha Megapithecus Trophy ×1','Alpha Dragon Trophy ×1','Alpha Raptor Claw ×1','Alpha Carnotaurus Arm ×1','Alpha Tyrannosaur Tooth ×1','Alpha Megalodon Fin ×1','Alpha Mosasaur Tooth ×1','Alpha Tusoteuthis Eye ×1','Alpha Leedsichthys Blubber ×1','(not consumed)']
	  } },

	// ─── Scorched Earth (Apr 2024) ───
	{ id:'manticore', name:'Manticore', map:'Scorched Earth', kind:'killable', difficulties:['gamma','beta','alpha'],
	  description:'Flying phase is immune. Burst damage during landings. META: Rex/Theri frontline with a Yutyrannus courage buff.',
	  maxPlayers:10, maxTames:20,
	  tribute: {
		gamma: ['Player level 55+','Artifact of the Gatekeeper ×1','Artifact of the Crag ×1','Artifact of the Destroyer ×1','Fire Talon ×2','Lightning Talon ×2','Poison Talon ×2'],
		beta:  ['Player level 70+','Artifact of the Gatekeeper ×1','Artifact of the Crag ×1','Artifact of the Destroyer ×1','Fire Talon ×10','Lightning Talon ×10','Poison Talon ×10'],
		alpha: ['Player level 95+','Artifact of the Gatekeeper ×1','Artifact of the Crag ×1','Artifact of the Destroyer ×1','Fire Talon ×20','Lightning Talon ×20','Poison Talon ×20']
	  }
	},

	// ─── The Center (Jun 2024) — single combined arena, NOT 3 separate bosses ───
	{ id:'center_combo', name:'Broodmother & Megapithecus', map:'The Center', kind:'killable', difficulties:['gamma','beta','alpha'],
	  description:'Combined Floating Island arena. Both bosses fight you on a 25-minute timer. Araneo swarms + boulder throws + Gigantopithecus minions.',
	  maxPlayers:10, maxTames:20,
	  tribute: {
		gamma: ['Player level 70+','Artifact of the Brute ×1','Artifact of the Clever ×1','Artifact of the Devourer ×1','Artifact of the Hunter ×1','Artifact of the Massive ×1','Artifact of the Pack ×1'],
		beta:  ['Player level 80+','Artifact of the Brute ×1','Artifact of the Clever ×1','Artifact of the Devourer ×1','Artifact of the Hunter ×1','Artifact of the Massive ×1','Artifact of the Pack ×1','Argentavis Talon ×10','Basilosaurus Blubber ×10','Megalania Toxin ×10','Megalodon Tooth ×10','Sarcosuchus Skin ×10','Sauropod Vertebra ×10','Spinosaurus Sail ×10','Thylacoleo Hook-Claw ×10','Titanoboa Venom ×10','Tusoteuthis Tentacle ×10'],
		alpha: ['Player level 90+','Artifact of the Brute ×1','Artifact of the Clever ×1','Artifact of the Devourer ×1','Artifact of the Hunter ×1','Artifact of the Massive ×1','Artifact of the Pack ×1','Argentavis Talon ×25','Basilosaurus Blubber ×25','Megalania Toxin ×25','Megalodon Tooth ×25','Sarcosuchus Skin ×25','Sauropod Vertebra ×25','Spinosaurus Sail ×25','Thylacoleo Hook-Claw ×25','Titanoboa Venom ×25','Tusoteuthis Tentacle ×25']
	  } },

	// ─── Aberration (Sep 2024) ───
	{ id:'rockwell', name:'Rockwell', map:'Aberration', kind:'killable', difficulties:['gamma','beta','alpha'],
	  description:'No flyers allowed. Target the glowing Element tentacle nodes. Reaper Kings excel here.',
	  maxPlayers:10, maxTames:20,
	  tribute: {
		gamma: ['Player level 60+','Artifact of the Depths ×1','Artifact of the Shadows ×1','Artifact of the Stalker ×1'],
		beta:  ['Player level 75+','Artifact of the Depths ×1','Artifact of the Shadows ×1','Artifact of the Stalker ×1','Basilisk Scale ×4','Nameless Venom ×12','Reaper Pheromone Gland ×2','Rock Drake Feather ×2'],
		alpha: ['Player level 100+','Artifact of the Depths ×1','Artifact of the Shadows ×1','Artifact of the Stalker ×1','Basilisk Scale ×8','Nameless Venom ×20','Reaper Pheromone Gland ×7','Rock Drake Feather ×7','Alpha Basilisk Fang ×1','Alpha Karkinos Claw ×1','Alpha Reaper King Barb ×1']
	  }
	},

	// ─── Extinction (Dec 2024) ───
	{ id:'forest_titan', name:'Forest Titan', map:'Extinction', kind:'tame', difficulties:[],
	  description:'Destroy the corruption nodes on its body to tame it for a while, or kill it for the trophy the King Titan fight needs.',
	  maxPlayers:10, maxTames:20,
	  tributeNotes:'Summon it at the Forest Titan Terminal in the Forest Cave. Artifact of Growth ×1, Corrupt Heart ×100, Sauropod Vertebra ×10, Tyrannosaurus Arm ×10.' },
	{ id:'ice_titan', name:'Ice Titan', map:'Extinction', kind:'tame', difficulties:[],
	  description:'Snow biome titan. Destroy its corruption nodes to tame it, or kill it for the trophy the King Titan fight needs.',
	  maxPlayers:10, maxTames:20,
	  tributeNotes:'Summon it at the Ice Titan Terminal in the Snow Dome. Artifact of the Void ×1, Corrupt Heart ×100, Spinosaurus Sail ×10, Therizino Claws ×10.' },
	{ id:'desert_titan', name:'Desert Titan', map:'Extinction', kind:'tame', difficulties:[],
	  description:'Flying titan raining lightning. Tame it as a massive flying platform, or kill it for the trophy the King Titan fight needs.',
	  maxPlayers:10, maxTames:20,
	  tributeNotes:'Summon it at the Desert Titan Terminal in the Desert Cave. Artifact of Chaos ×1, Corrupt Heart ×100, Fire Talon ×10, Sarcosuchus Skin ×10.' },
	{ id:'king_titan', name:'King Titan', map:'Extinction', kind:'killable', difficulties:['gamma','beta','alpha'],
	  description:'Open-arena fight at the Forbidden Zone. Target the corruption nodes on its body. Every tier needs the Desert, Forest and Ice Titan trophies; Beta and Alpha also need the previous tier\'s King Titan trophy.',
	  maxPlayers:10, maxTames:20,
	  tribute: {
		gamma: ['Corrupt Heart ×150','Alpha Tyrannosaur Tooth ×5','Titanoboa Venom ×10','Desert Titan Trophy ×1','Forest Titan Trophy ×1','Ice Titan Trophy ×1'],
		beta:  ['Corrupt Heart ×300','Alpha Tyrannosaur Tooth ×10','Titanoboa Venom ×20','Desert Titan Trophy ×1','Forest Titan Trophy ×1','Ice Titan Trophy ×1','Gamma King Titan Trophy ×1'],
		alpha: ['Corrupt Heart ×300','Alpha Tyrannosaur Tooth ×10','Titanoboa Venom ×20','Giganotosaurus Heart ×20','Spinosaurus Sail ×20','Desert Titan Trophy ×1','Forest Titan Trophy ×1','Ice Titan Trophy ×1','Beta King Titan Trophy ×1']
	  } },

	// ─── Astraeos (Feb 2025, premium partner) ───
	{ id:'hydraskos', name:'Hydraskos, The Unbroken', map:'Astraeos', kind:'killable', difficulties:['gamma','beta','alpha'],
	  description:'Five-headed serpent with elemental breath (Fire/Ice/Dark/Lightning/Poison). Attack from behind. META: Stego tanks + Deinonychus bleed.',
	  maxPlayers:10, maxTames:20,
	  tribute: {
		gamma: ['Player level 55+','Artifact of the Cunning ×1','Artifact of the Immune ×1','Artifact of the Skylord ×1','Artifact of the Strong ×1'],
		beta:  ['Player level 75+','Artifact of the Cunning ×1','Artifact of the Immune ×1','Artifact of the Skylord ×1','Artifact of the Strong ×1','Allosaurus Brain ×5','Basilosaurus Blubber ×5','Giganotosaurus Heart ×1','Tusoteuthis Tentacle ×5','Tyrannosaurus Arm ×5','Yutyrannus Lungs ×5'],
		alpha: ['Player level 100+','Artifact of the Cunning ×1','Artifact of the Immune ×1','Artifact of the Skylord ×1','Artifact of the Strong ×1','Allosaurus Brain ×10','Basilosaurus Blubber ×10','Giganotosaurus Heart ×2','Tusoteuthis Tentacle ×10','Tyrannosaurus Arm ×15','Yutyrannus Lungs ×10']
	  } },
	{ id:'natrix', name:'Natrix, the Devious', map:'Astraeos', kind:'killable', difficulties:['gamma','beta','alpha'],
	  description:'Medusa-style boss. Summons Araneo, Titanoboa, Onyc with torpor/disease debuffs. Swamp arena.',
	  maxPlayers:10, maxTames:20,
	  tribute: {
		gamma: ['Player level 30+','Artifact of the Clever ×1','Artifact of the Hunter ×1','Artifact of the Massive ×1'],
		beta:  ['Player level 50+','Artifact of the Clever ×1','Artifact of the Hunter ×1','Artifact of the Massive ×1','Argentavis Talon ×5','Sarcosuchus Skin ×5','Sauropod Vertebra ×5','Titanoboa Venom ×5'],
		alpha: ['Player level 70+','Artifact of the Clever ×1','Artifact of the Hunter ×1','Artifact of the Massive ×1','Argentavis Talon ×10','Sarcosuchus Skin ×10','Sauropod Vertebra ×10','Titanoboa Venom ×10']
	  } },
	{ id:'thodes', name:'Thodes, the Widowmaker', map:'Astraeos', kind:'killable', difficulties:['gamma','beta','alpha'],
	  description:'Damage-resistant until eye glows — shoot the eye to open damage windows. Club melee, close quarters.',
	  maxPlayers:10, maxTames:20,
	  tribute: {
		gamma: ['Player level 45+','Artifact of the Brute ×1','Artifact of the Pack ×1','Artifact of the Devourer ×1'],
		beta:  ['Player level 65+','Artifact of the Brute ×1','Artifact of the Pack ×1','Artifact of the Devourer ×1','Megalodon Tooth ×5','Megalania Toxin ×5','Spinosaurus Sail ×5','Therizino Claws ×5','Thylacoleo Hook-Claw ×5'],
		alpha: ['Player level 85+','Artifact of the Brute ×1','Artifact of the Pack ×1','Artifact of the Devourer ×1','Megalodon Tooth ×10','Megalania Toxin ×10','Spinosaurus Sail ×10','Therizino Claws ×10','Thylacoleo Hook-Claw ×10']
	  } },
	{ id:'thanatos', name:'Thanatos', map:'Astraeos', kind:'world', difficulties:[],
	  description:'World boss. Spawns naturally in Therokis region on a periodic timer — no summon ritual. 15-minute fight with lava-river positioning. META: Giga, Carcha, Dreadnoughtus, Wyverns.',
	  maxPlayers:10, maxTames:20,
	  tributeNotes:'No tribute — wait for natural spawn in Therokis.' },
	{ id:'pulmonoscorpius_monarch', name:'Pulmonoscorpius Monarch', map:'Astraeos', kind:'killable', difficulties:['gamma'],
	  description:'Giant scorpion that roams the dunes of Pyranthos looking for prey. You find it, you don\'t summon it.',
	  maxPlayers:10, maxTames:20,
	  tributeNotes:'No tribute — it wanders the dunes of Pyranthos.' },
	{ id:'minotarchos', name:'Minotarchos', map:'Astraeos', kind:'killable', difficulties:['gamma'],
	  description:'Giant Minotaur with golden chains, inside his Labyrinth. Reward: Artifact of the Strong + 30 Element.',
	  maxPlayers:10, maxTames:20,
	  tribute: { gamma: ['Corrupt Heart ×2','Corrupted Nodule ×25','Lightning Talon ×5','Megalodon Tooth ×25','Thylacoleo Hook-Claw ×10'] } },
	{ id:'erymanthian_kalydonios', name:'Erymanthian & Kalydonios', map:'Astraeos', kind:'killable', difficulties:['gamma'],
	  description:'Two giant Daeodons at once, terminal in northern Lemnokis. Erymanthian burns, Kalydonios spreads poison gas. 125,000 HP each. Reward: 30 Element each.',
	  maxPlayers:10, maxTames:20,
	  tribute: { gamma: ['Corrupt Heart ×2','Corrupted Nodule ×25','Fire Talon ×5','Poison Talon ×5','Therizino Claws ×10'] } },

	// ─── Astraeos: Heaven & Abyss (Aug 2026) — two Kraken finales + new minibosses ───
	{ id:'abyssalus', name:'Abyssalus, the Void Beneath', map:'Astraeos', kind:'killable', difficulties:['gamma','beta','alpha'],
	  description:'Colossal underwater Kraken (5 / 7 / 9 tentacles by tier) reached through the Thassalanthos Terminal. Cold, underwater arena — bring SCUBA. Beat both Krakens to Ascend.',
	  maxPlayers:10, maxTames:20,
	  tribute: {
		gamma: ['Player level 60+','Astral Soul ×20','Gamma Natrix Trophy ×1','Gamma Thodes Trophy ×1','Gamma Hydraskos Trophy ×1'],
		beta:  ['Player level 75+','Astral Soul ×50','Beta Natrix Trophy ×1','Beta Thodes Trophy ×1','Beta Hydraskos Trophy ×1'],
		alpha: ['Player level 100+','Astral Soul ×100','Alpha Natrix Trophy ×1','Alpha Thodes Trophy ×1','Alpha Hydraskos Trophy ×1']
	  } },
	{ id:'shallocis', name:'Shallocis, the Void Above', map:'Astraeos', kind:'killable', difficulties:['gamma','beta','alpha'],
	  description:'The largest creature in ARK — a surface Kraken fought only with ships, reached through the Kraken Terminal. Harder of the two Kraken finales.',
	  maxPlayers:10, maxTames:20,
	  tribute: {
		gamma: ['Player level 60+','Hex Coins ×60','Gamma Natrix Trophy ×1','Gamma Thodes Trophy ×1','Gamma Hydraskos Trophy ×1'],
		beta:  ['Player level 75+','Hex Coins ×150','Beta Natrix Trophy ×1','Beta Thodes Trophy ×1','Beta Hydraskos Trophy ×1'],
		alpha: ['Player level 100+','Hex Coins ×300','Alpha Natrix Trophy ×1','Alpha Thodes Trophy ×1','Alpha Hydraskos Trophy ×1']
	  } },
	{ id:'colossus', name:'Colossus', map:'Astraeos', kind:'killable', difficulties:['gamma'],
	  description:'Living stone statue miniboss, terminal in southwestern Helianthos. Slow, 200k HP, weak to fire — but teleports home and fully heals if pulled too far. Reward: 30 Element.',
	  maxPlayers:10, maxTames:20,
	  tribute: { gamma: ['Corrupt Heart ×2','Alpha Rex Trophy ×1','Alpha Raptor Claw ×5','Acro Adrenal Gland ×10','Astral Soul ×10'] } },
	{ id:'kroaratos', name:'Kroaratos', map:'Astraeos', kind:'killable', difficulties:['gamma'],
	  description:'Giant miniboss Boaratos, terminal in northwestern Helianthos. 500k HP, torpor immune, Titan-level fight; its explosion hits ~1,500-1,700. Reward: 60 Element + Boaratos Spartan Saddle Skin.',
	  maxPlayers:10, maxTames:20,
	  tribute: { gamma: ['Corrupt Heart ×5','Fire Talon ×5','Giganotosaurus Heart ×1','Boaratos Tusk ×10','Flaming Boaratos Tusk ×3','Astral Soul ×10'] } },

	// ─── Ragnarok (ASA, Jun 2025) — Nunatak replaces ASE Dragon/Manticore combo ───
	{ id:'nunatak', name:'Nunatak', map:'Ragnarok', kind:'killable', difficulties:['gamma','beta','alpha'],
	  description:'Colossal Ice Wyvern. Flyers banned in arena. Summons Ice Worm adds. Alpha ~1.25M HP, drops ~550 Element on kill. Player lvl 70/80/90.',
	  maxPlayers:10, maxTames:20,
	  tribute: {
		gamma: ['Player level 70+','Artifact of the Clever ×1','Artifact of the Cunning ×1','Artifact of the Devious ×1','Artifact of the Devourer ×1','Artifact of the Hunter ×1','Artifact of the Immune ×1','Artifact of the Massive ×1','Artifact of the Pack ×1','Artifact of the Skylord ×1','Artifact of the Strong ×1'],
		beta:  ['Player level 80+','Artifact of the Clever ×1','Artifact of the Cunning ×1','Artifact of the Devious ×1','Artifact of the Devourer ×1','Artifact of the Hunter ×1','Artifact of the Immune ×1','Artifact of the Massive ×1','Artifact of the Pack ×1','Artifact of the Skylord ×1','Artifact of the Strong ×1','Argentavis Talon ×10','Basilosaurus Blubber ×5','Megalania Toxin ×10','Megalodon Tooth ×10','Sarcosuchus Skin ×10','Sauropod Vertebra ×10','Spinosaurus Sail ×10','Thylacoleo Hook-Claw ×10','Titanoboa Venom ×10','Tusoteuthis Tentacle ×10'],
		alpha: ['Player level 90+','Artifact of the Clever ×1','Artifact of the Cunning ×1','Artifact of the Devious ×1','Artifact of the Devourer ×1','Artifact of the Hunter ×1','Artifact of the Immune ×1','Artifact of the Massive ×1','Artifact of the Pack ×1','Artifact of the Skylord ×1','Artifact of the Strong ×1','Argentavis Talon ×25','Basilosaurus Blubber ×10','Megalania Toxin ×25','Megalodon Tooth ×25','Sarcosuchus Skin ×25','Sauropod Vertebra ×25','Spinosaurus Sail ×25','Thylacoleo Hook-Claw ×25','Titanoboa Venom ×25','Tusoteuthis Tentacle ×25']
	  }
	},
	{ id:'iceworm_queen', name:'Iceworm Queen', map:'Ragnarok', kind:'world', difficulties:[],
	  description:'Dungeon-style boss beneath Blizzard Peak. No tier system — single high-difficulty encounter with loot crate rewards.',
	  maxPlayers:10, maxTames:20,
	  tributeNotes:'No tribute — enter the Frozen Dungeon.' },

	// ─── Valguero (ASA, Oct 2025) — Grendel replaces ASE Forsaken Oasis triple ───
	{ id:'grendel', name:'Grendel', map:'Valguero', kind:'killable', difficulties:['gamma','beta','alpha'],
	  description:'Massive Megaraptor-type. Bleed damage is the main threat. Fog phase requires lighting the arena braziers. META: Therizinosaur DPS, Daeodon heal-passive, Yutyrannus courage buff.',
	  maxPlayers:10, maxTames:20,
	  tribute: {
		gamma: ['Player level 70+','Artifact of the Devourer ×1','Artifact of the Pack ×1','Artifact of the Skylord ×1','Allosaurus Brain ×5','Argentavis Talon ×5','Sauropod Vertebra ×5','Sarcosuchus Skin ×5','Titanoboa Venom ×5'],
		beta:  ['Player level 80+','Artifact of the Cunning ×1','Artifact of the Immune ×1','Artifact of the Strong ×1','Allosaurus Brain ×10','Argentavis Talon ×8','Sauropod Vertebra ×8','Sarcosuchus Skin ×8','Titanoboa Venom ×5','Tyrannosaurus Arm ×10'],
		alpha: ['Player level 90+','Artifact of the Brute ×1','Artifact of the Crag ×1','Artifact of the Destroyer ×1','Artifact of the Gatekeeper ×1','Allosaurus Brain ×15','Argentavis Talon ×15','Giganotosaurus Heart ×2','Sarcosuchus Skin ×10','Titanoboa Venom ×10','Tyrannosaurus Arm ×15']
	  }
	},

	// ─── Lost Colony (Dec 2025) — single chained Red-Handed encounter (Lost King → Lost Queen) ───
	{ id:'lost_combo', name:'Lost King & Lost Queen', map:'Lost Colony', kind:'killable', difficulties:['gamma','beta','alpha'],
	  description:'Chained arena encounter — defeat the Lost King first, then the Lost Queen auto-triggers on cutscene. Phase 1: Gigadesmodus + power-pole rotation. Phase 2: foot duel + healing-tether break. Player lvl 55/70/95.',
	  maxPlayers:10, maxTames:20,
	  tribute: {
		gamma: ['Player level 55+','Alpha Zombie Brains ×1','Neophyte Horns ×5','Minor Aberrant Sigil ×100','Minor Crimson Sigil ×100'],
		beta:  ['Player level 70+','Alpha Ossidon Skull ×1','Alpha Zombie Brains ×5','Neophyte Horns ×10','Greater Aberrant Sigil ×150','Greater Crimson Sigil ×150'],
		alpha: ['Player level 95+','Alpha Ossidon Skull ×5','Alpha Zombie Brains ×10','Neophyte Horns ×15','Prime Aberrant Sigil ×200','Prime Crimson Sigil ×200']
	  } },

	// ─── Genesis Ascended Part 1 (Jul 2026) ───
	{ id:'moeder', name:'Moeder, Master of the Ocean', map:'Genesis: Part 1', kind:'killable', difficulties:['gamma','beta','alpha'],
	  description:'Giant eel boss in the Ocean biome, fought in the Moeder Arena via the Mission Dispatcher ("One Tough Moeder"). Bring strong aquatic tames.',
	  maxPlayers:10, maxTames:20,
	  tributeNotes:'No tribute items — start the "One Tough Moeder" mission at a Mission Dispatcher. (Wiki only documents the ASE version so far; verify the Ascended requirements in-game.)' },
	{ id:'master_controller', name:'Corrupted Master Controller', map:'Genesis: Part 1', kind:'killable', difficulties:['gamma','beta','alpha'],
	  description:'Genesis Part 1 finale in the System Root ("The Final Test"). Talk to HLN-A and choose Arrival Protocol, then pick a difficulty.',
	  maxPlayers:10, maxTames:20,
	  tribute: {
		gamma: ['Missions completed by the teleporting survivor ×58','(ASE figures — verify in Genesis Ascended)'],
		beta:  ['Missions completed ×116','(ASE figures — verify in Genesis Ascended)'],
		alpha: ['Missions completed ×168','(ASE figures — verify in Genesis Ascended)']
	  } },

	// ─── Dragontopia (Dec 2026) ───
	{ id:'drathorak', name:'Drathorak', map:'Dragontopia', kind:'killable', difficulties:['gamma','beta','alpha'],
	  description:'Colossal stone dragon, Dragontopia finale. Flyers only. Break every armor plate, then hit its energy crystal with a Draconic Tek Sword while Stone Constructs guard it. Chance to earn a tamed Drathorak (25 / 50 / 75%).',
	  maxPlayers:10, maxTames:20,
	  tribute: {
		gamma: ['Player level 55+','Corrupted Alchemy Crystal ×3','Gold Ingot ×25','Zuffin Scales ×5','Qilin Scales ×5','Silvanor Scales ×5','Relight every Watchtower first','Draconic Tek Sword for the crystal phase'],
		beta:  ['Player level 70+','Corrupted Alchemy Crystal ×8','Gold Ingot ×50','Pyraxus Scales ×10','Lumina Scales ×10','Nanuqo Scales ×10','Vitryon Scales ×10','Relight every Watchtower first','Draconic Tek Sword for the crystal phase'],
		alpha: ['Player level 95+','Corrupted Alchemy Crystal ×15','Gold Ingot ×100','Umbra Scales ×10','Xeranox Scales ×10','Khoron Quartz Scales ×5','Khoron Toxic Scales ×5','Relight every Watchtower first','Draconic Tek Sword for the crystal phase']
	  } },

	// ─── COMING SOON — confirmed in ASA pipeline but not yet released ───
	{ id:'soon_genesis2', name:'Genesis: Part 2 (Ascended)', map:'Genesis: Part 2', kind:'soon', difficulties:[],
	  description:'Expected Q2 2027 — free release. Will include Rockwell Prime as the multi-phase finale.',
	  maxPlayers:10, maxTames:20,
	  tributeNotes:'Release pending.' },
	{ id:'soon_lost_island', name:'Dinopithecus King', map:'Lost Island', kind:'soon', difficulties:[],
	  description:'Lost Island Ascended port not yet released. ASE roster: Dinopithecus King at gamma/beta/alpha.',
	  maxPlayers:10, maxTames:20,
	  tributeNotes:'Release pending.' },
	{ id:'soon_crystal', name:'Crystal Wyvern Queen', map:'Crystal Isles', kind:'soon', difficulties:[],
	  description:'Crystal Isles Ascended port not yet released. ASE roster: Crystal Wyvern Queen at gamma/beta/alpha.',
	  maxPlayers:10, maxTames:20,
	  tributeNotes:'Release pending.' },
	{ id:'soon_fjordur', name:'Fenrisúlfr', map:'Fjordur', kind:'soon', difficulties:[],
	  description:'Fjordur Ascended port deprioritized. ASE roster: Beyla, Hati & Skoll, Steinbjörn, plus final boss Fenrisúlfr.',
	  maxPlayers:10, maxTames:20,
	  tributeNotes:'Release pending.' }
];

/** Boss entry → the Dex creature(s) you fight there. */
const FIGHTS: Record<string, string[]> = {
	broodmother: ['Broodmother Lysrix'], megapithecus: ['Megapithecus'], dragon: ['Dragon'], overseer: ['Overseer'], manticore: ['Manticore'],
	center_combo: ['Broodmother Lysrix', 'Megapithecus'], rockwell: ['Rockwell'], forest_titan: ['Forest Titan'], ice_titan: ['Ice Titan'],
	desert_titan: ['Desert Titan'], king_titan: ['King Titan'], hydraskos: ['Hydraskos'], natrix: ['Natrix'], thodes: ['Thodes'], thanatos: ['Thanatos'],
	pulmonoscorpius_monarch: ['Pulmonoscorpius Monarch'], minotarchos: ['Minotarchos'], erymanthian_kalydonios: ['Erymanthian and Kalydonios'],
	abyssalus: ['Abyssalus'], shallocis: ['Shallocis'], colossus: ['Colossus'], kroaratos: ['Kroaratos'], nunatak: ['Nunatak'], iceworm_queen: ['Iceworm Queen'],
	grendel: ['Grendel'], lost_combo: ['Lost King', 'Lost Queen'], moeder: ['Moeder'], master_controller: ['Corrupted Master Controller'], drathorak: ['Drathorak']
};

/** The fights a Dex creature appears in (what it takes to start each one). */
export const bossesFor = (species: string): Boss[] => BOSSES.filter((b) => b.kind !== 'soon' && FIGHTS[b.id]?.includes(species));
