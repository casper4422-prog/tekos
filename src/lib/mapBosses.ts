/**
 * Static map-boss data for the Boss Ready badge system.
 *
 * Variants (S-, Tek, R-, X-) of a required species count too (user decision
 * 2026-12-18) — listed explicitly with their exact species-database.js names.
 * Aberrant forms are separate species and only count where listed.
 *
 * Each surviving badge now requires:
 *   - A specific species (or species list) at a specific tier (typically Alpha Ready)
 *   - Optional minimum total Stamina (base + mutation levels)
 *   - A success-outcome BossRecord for that arena
 *
 * Dec 2026: 6 more added (Abyssal Diver, Stonebreaker, Titan Slayer, Crown
 * Breaker, Deep Hunter, Sky Sovereign) + Conquest (war-room wins) and
 * Collection (owned species) badge sets below.
 *
 * Pruned (May 2026) — keep only the 7 currently-tracked specialist badges.
 *   Removed: Overseer, Center Combo, all Extinction (Titans + King Titan),
 *   all Astraeos, all Lost Colony, Iceworm Queen, and the coming-soon stubs.
 */

import { TAMEABLE_FLYERS } from './speciesGroups';

export type MapId =
    | 'island' | 'scorched' | 'aberration'
    | 'ragnarok' | 'valguero'
    | 'astraeos' | 'lostcolony' | 'genesis1' | 'dragontopia';

export type BossTier = 'gamma' | 'beta' | 'alpha' | 'titan';

export type MapBoss = {
    id: string;
    map: MapId;
    name: string;
    description: string;
    iconColor: string; // hex
    /** Accepted species (canonical names from species-database.js). Match is case-insensitive exact. */
    requiredSpecies: string[];
    /** Minimum Boss Ready tier the qualifying creature must have reached. Defaults to 'alpha'. */
    requiredTier: BossTier;
    /** Optional extra stat floor: total STA (base + mutation + domestic levels). */
    minStamina?: number;
    /** Optional extra stat floor: total OXY (base + mutation + domestic levels). */
    minOxygen?: number;
    /** Any species qualifies (only the tier / stat floors matter). */
    anySpecies?: boolean;
    /** War-room boss names that count as a win for this badge (lowercase, exact).
     *  Defaults to the legacy loose match on id / first word of the badge name. */
    bossMatch?: string[];
};

export const MAP_NAMES: Record<MapId, string> = {
    island:     'The Island',
    scorched:   'Scorched Earth',
    aberration: 'Aberration',
    ragnarok:   'Ragnarok',
    valguero:   'Valguero',
    astraeos:   'Astraeos',
    lostcolony: 'Lost Colony',
    genesis1:   'Genesis: Part 1',
    dragontopia:'Dragontopia'
};

// Water tames that can fight underwater bosses (incl. variants).
const WATER_TAMES = [
    'Megalodon', 'S-Megalodon', 'X-Megalodon', 'Aberrant Megalodon',
    'Mosasaurus', 'S-Mosasaurus', 'X-Mosasaurus',
    'Tusoteuthis',
    'Basilosaurus', 'S-Basilosaurus', 'X-Basilosaurus', 'Aberrant Basilosaurus'
];
// Fire tames for fire-weak bosses (incl. variants).
const FIRE_TAMES = ['Fire Wyvern', 'S-Fire Wyvern', 'Pyraxus', 'Magmasaur', 'S-Magmasaur', 'Boaratos'];

export const MAP_BOSSES: MapBoss[] = [
    // ─── The Island ───
    {
        id: 'broodmother', map: 'island', name: 'Broodmother Specialist',
        description: 'Alpha Ready Megatherium',
        iconColor: '#22c55e',
        requiredSpecies: ['Megatherium', 'R-Megatherium'],
        requiredTier:    'alpha'
    },
    {
        id: 'megapithecus', map: 'island', name: 'Megapithecus Specialist',
        description: 'Alpha Ready Rex',
        iconColor: '#8b5cf6',
        requiredSpecies: ['Rex', 'X-Rex', 'Tek Rex', 'S-Rex'],
        requiredTier:    'alpha'
    },
    {
        id: 'dragon', map: 'island', name: 'Dragon Specialist',
        description: 'Alpha Ready Therizinosaur',
        iconColor: '#ef4444',
        requiredSpecies: ['Therizinosaur', 'S-Therizinosaurus'],
        requiredTier:    'alpha'
    },

    // ─── Scorched Earth ───
    {
        id: 'manticore', map: 'scorched', name: 'Manticore Specialist',
        description: 'Alpha Ready Rex or Wyvern · 100+ Stamina',
        iconColor: '#fbbf24',
        requiredSpecies: [
            'Rex','X-Rex','Tek Rex','S-Rex',
            'Fire Wyvern','Lightning Wyvern','Poison Wyvern','Ice Wyvern',
            'S-Fire Wyvern','S-Lightning Wyvern','S-Poison Wyvern','S-Ice Wyvern',
            'Crystal Wyvern','Ember Crystal Wyvern','Tropical Crystal Wyvern','Blood Crystal Wyvern'
        ],
        requiredTier:    'alpha',
        minStamina:      100
    },

    // ─── Aberration ───
    {
        id: 'rockwell', map: 'aberration', name: 'Rockwell Slayer',
        description: 'Alpha Ready Rock Drake or Aberrant Megalosaurus',
        iconColor: '#a855f7',
        requiredSpecies: ['Rock Drake', 'S-Rock Drake', 'Aberrant Megalosaurus'],
        requiredTier:    'alpha'
    },

    // ─── Ragnarok ───
    {
        id: 'nunatak', map: 'ragnarok', name: 'Nunatak Slayer',
        description: 'Alpha Ready Rex or Ice Wyvern · 100+ Stamina',
        iconColor: '#06b6d4',
        requiredSpecies: ['Rex', 'X-Rex', 'Tek Rex', 'S-Rex', 'Ice Wyvern', 'S-Ice Wyvern'],
        requiredTier:    'alpha',
        minStamina:      100
    },

    // ─── Valguero ───
    {
        id: 'grendel', map: 'valguero', name: 'Grendel Slayer',
        description: 'Alpha Ready Deinonychus · 100+ Stamina',
        iconColor: '#ef4444',
        requiredSpecies: ['Deinonychus', 'S-Deinonychus'],
        requiredTier:    'alpha',
        minStamina:      100
    },

    // ─── Astraeos (added 2026-12-18) ───
    {
        id: 'abyssalus', map: 'astraeos', name: 'Abyssal Diver',
        description: 'Beat Abyssalus · Alpha Ready water tame (Megalodon, Mosasaurus, Tusoteuthis, Basilosaurus) · 150+ Oxygen',
        iconColor: '#0ea5e9',
        requiredSpecies: WATER_TAMES,
        requiredTier:    'alpha',
        minOxygen:       150,
        bossMatch:       ['abyssalus, the void beneath']
    },
    {
        id: 'colossus', map: 'astraeos', name: 'Stonebreaker',
        description: 'Beat the Colossus · Gamma Ready fire tame (Fire Wyvern, Pyraxus, Magmasaur, Boaratos)',
        iconColor: '#f97316',
        requiredSpecies: FIRE_TAMES,
        requiredTier:    'gamma',
        bossMatch:       ['colossus']
    },
    {
        id: 'kroaratos', map: 'astraeos', name: 'Titan Slayer',
        description: 'Beat Kroaratos · any Titan Ready tame',
        iconColor: '#ef4444',
        requiredSpecies: [],
        anySpecies:      true,
        requiredTier:    'titan',
        bossMatch:       ['kroaratos']
    },

    // ─── Lost Colony ───
    {
        id: 'lost_combo', map: 'lostcolony', name: 'Crown Breaker',
        description: 'Beat Lost King & Lost Queen · Alpha Ready tame · 100+ Stamina',
        iconColor: '#eab308',
        requiredSpecies: [],
        anySpecies:      true,
        requiredTier:    'alpha',
        minStamina:      100,
        bossMatch:       ['lost king & lost queen']
    },

    // ─── Genesis: Part 1 ───
    {
        id: 'moeder', map: 'genesis1', name: 'Deep Hunter',
        description: 'Beat Moeder · Beta Ready water tame (Megalodon, Mosasaurus, Tusoteuthis, Basilosaurus)',
        iconColor: '#14b8a6',
        requiredSpecies: WATER_TAMES,
        requiredTier:    'beta',
        bossMatch:       ['moeder, master of the ocean']
    },

    // ─── Dragontopia ───
    {
        id: 'drathorak', map: 'dragontopia', name: 'Sky Sovereign',
        description: 'Beat Drathorak · Beta Ready flyer (flyers only in the arena)',
        iconColor: '#a855f7',
        requiredSpecies: [...TAMEABLE_FLYERS],
        requiredTier:    'beta',
        bossMatch:       ['drathorak']
    }
];

// ─── War-room boss rosters per map (names must match the Overseer BOSSES list) ───
// Arena bosses + minibosses only; world bosses, field-tame Titans and coming-soon
// stubs are excluded. Used by the per-map Conqueror badges.
export const MAP_ROSTER: Array<{ id: string; map: string; bosses: string[] }> = [
    { id: 'island',      map: 'The Island',      bosses: ['Broodmother Lysrix', 'Megapithecus', 'Dragon', 'Overseer'] },
    { id: 'center',      map: 'The Center',      bosses: ['Broodmother & Megapithecus'] },
    { id: 'scorched',    map: 'Scorched Earth',  bosses: ['Manticore'] },
    { id: 'aberration',  map: 'Aberration',      bosses: ['Rockwell'] },
    { id: 'extinction',  map: 'Extinction',      bosses: ['King Titan'] },
    { id: 'ragnarok',    map: 'Ragnarok',        bosses: ['Nunatak'] },
    { id: 'valguero',    map: 'Valguero',        bosses: ['Grendel'] },
    { id: 'astraeos',    map: 'Astraeos',        bosses: ['Hydraskos, The Unbroken', 'Natrix, the Devious', 'Thodes, the Widowmaker', 'Pulmonoscorpius Monarch', 'Minotarchos', 'Erymanthian & Kalydonios', 'Abyssalus, the Void Beneath', 'Shallocis, the Void Above', 'Colossus', 'Kroaratos'] },
    { id: 'lostcolony',  map: 'Lost Colony',     bosses: ['Lost King & Lost Queen'] },
    { id: 'genesis1',    map: 'Genesis: Part 1', bosses: ['Moeder, Master of the Ocean', 'Corrupted Master Controller'] },
    { id: 'dragontopia', map: 'Dragontopia',     bosses: ['Drathorak'] }
];

export type ConquestBadge = { id: string; name: string; description: string; iconColor: string; group: 'conquest' | 'conqueror' };

export const CONQUEST_BADGES: ConquestBadge[] = [
    { id: 'kraken_slayer', group: 'conquest', name: 'Kraken Slayer', iconColor: '#0ea5e9',
      description: 'Beat both Krakens — Abyssalus and Shallocis — at any tier.' },
    { id: 'void_walker', group: 'conquest', name: 'Void Walker', iconColor: '#ffd700',
      description: 'Beat both Krakens at Alpha. Below and above, the void is yours.' },
    { id: 'captain_void', group: 'conquest', name: 'Captain of the Void', iconColor: '#38bdf8',
      description: 'Beat Shallocis — a fight won from the deck of a ship, not a saddle.' },
    { id: 'final_test', group: 'conquest', name: 'Final Test', iconColor: '#94a3b8',
      description: 'Beat the Corrupted Master Controller and pass the Final Test.' },
    { id: 'gauntlet', group: 'conquest', name: 'The Gauntlet', iconColor: '#ffd700',
      description: 'Beat 10 different bosses at Alpha.' },
    ...MAP_ROSTER.map(r => ({
        id: `conqueror_${r.id}`, group: 'conqueror' as const, name: `${r.map} Conqueror`, iconColor: '#ffd700',
        description: r.bosses.length === 1 ? `Beat ${r.bosses[0]}.` : `Beat every boss on ${r.map} (${r.bosses.length}).`
    }))
];

export type CollectionBadge = { id: string; name: string; description: string; iconColor: string; species: string[][] };

/** Each inner array is one requirement; owning ANY species in it satisfies that requirement. */
export const COLLECTION_BADGES: CollectionBadge[] = [
    { id: 'drathorak_chosen', name: "Drathorak's Chosen", iconColor: '#a855f7',
      description: 'A Drathorak logged in your specimens — the rare reward from the Dragontopia finale.',
      species: [['Drathorak']] },
    { id: 'eclipsar', name: 'Eclipsar', iconColor: '#e2e8f0',
      description: 'Own an Umbra and a Lumina — night and day, stronger together.',
      species: [['Umbra'], ['Lumina']] },
    { id: 'elemental_court', name: 'Elemental Court', iconColor: '#22d3ee',
      description: 'Own Nanuqo, Pyraxus, Vitryon and Silvanor — frost, fire, lightning and nature.',
      species: [['Nanuqo'], ['Pyraxus'], ['Vitryon'], ['Silvanor']] },
    { id: 'dragon_hoard', name: 'Dragon Hoard', iconColor: '#ffd700',
      description: 'Own all 11 Dragontopia dragons.',
      species: [['Umbra'], ['Lumina'], ['Gargantar', 'S-Gargantar'], ['Xeranox'], ['Khoron'], ['Zuffin'], ['Vitryon'], ['Silvanor'], ['Nanuqo'], ['Pyraxus'], ['Qilin']] }
];

type WinRecord = { bossName: string; difficulty?: string | null; outcome: string };
const norm = (s: string) => (s || '').trim().toLowerCase();

export function computeConquestBadges(records: WinRecord[]): Record<string, { earned: boolean; reason?: string }> {
    const wins = records.filter(r => r.outcome === 'success');
    const won = (name: string) => wins.some(w => norm(w.bossName) === norm(name));
    const wonAlpha = (name: string) => wins.some(w => norm(w.bossName) === norm(name) && norm(w.difficulty ?? '') === 'alpha');
    const out: Record<string, { earned: boolean; reason?: string }> = {};
    const A = 'Abyssalus, the Void Beneath', S = 'Shallocis, the Void Above';
    const krakens = [A, S].filter(won).length;
    out.kraken_slayer = { earned: krakens === 2, reason: `${krakens}/2 Krakens` };
    const alphaKrakens = [A, S].filter(wonAlpha).length;
    out.void_walker = { earned: alphaKrakens === 2, reason: `${alphaKrakens}/2 at Alpha` };
    out.captain_void = { earned: won(S) };
    out.final_test = { earned: won('Corrupted Master Controller') };
    const alphaBosses = new Set(wins.filter(w => norm(w.difficulty ?? '') === 'alpha').map(w => norm(w.bossName))).size;
    out.gauntlet = { earned: alphaBosses >= 10, reason: `${Math.min(alphaBosses, 10)}/10 bosses at Alpha` };
    for (const r of MAP_ROSTER) {
        const n = r.bosses.filter(won).length;
        out[`conqueror_${r.id}`] = { earned: n === r.bosses.length, reason: `${n}/${r.bosses.length}` };
    }
    return out;
}

export function computeCollectionBadges(ownedSpecies: Iterable<string>): Record<string, { earned: boolean; reason?: string }> {
    const owned = new Set(Array.from(ownedSpecies, norm));
    const out: Record<string, { earned: boolean; reason?: string }> = {};
    for (const b of COLLECTION_BADGES) {
        const met = b.species.filter(group => group.some(sp => owned.has(norm(sp)))).length;
        out[b.id] = { earned: met === b.species.length, reason: `${met}/${b.species.length}` };
    }
    return out;
}

export const ULTIMATE_BADGES = [
    { id:'overseer',  map:'island'  as MapId|null, name:'Overseer Challenger',
      description:'Took the Overseer down at Alpha — after all three Island guardians fell first.', iconColor:'#ffd700' },
    { id:'ascension', map:null as MapId|null, name:'Ascension Master',
      description:'Story arc finished. Every released map\'s final boss has your name on it.', iconColor:'#ffd700' },
    { id:'world',     map:null, name:'World Conqueror',
      description:'Every released boss on every map. The roster doesn\'t scare you anymore.', iconColor:'#ffd700' },
    { id:'perfect',   map:null, name:'Perfect Breeder',
      description:'Alpha-tier kills logged on ten different species. You don\'t main one dino, you build the whole lineup.', iconColor:'#ffd700' },
    { id:'frostbite', map:'ragnarok' as MapId|null, name:'Frostbite Champion',
      description:'Nunatak down at Alpha. The ice didn\'t hold.', iconColor:'#00b4ff' },
    { id:'ragnarok',  map:'ragnarok' as MapId|null, name:'Ragnarok Ascended',
      description:'Took Nunatak with cold-vulnerable tames only. Stripped the meta and won anyway.', iconColor:'#ffd700' }
];

export const SPECIAL_ACHIEVEMENTS = [
    { id:'diversity',  name:'Diversity Master',   description:'Boss Ready earned on ten different species. You don\'t play one tame, you play the roster.', target:10 },
    { id:'collection', name:'Perfect Collection', description:'Diamond Bloodline on five species. The whole roster breathes pedigree.', target:5 },
    { id:'underdog',   name:'Underdog Victory',   description:'Took down an Alpha boss with non-meta tames only. The wild remembers.', target:1 },
    { id:'community',  name:'Community Hero',     description:'Helped ten other survivors earn their first Boss Ready badge. The tribe carries the tribe.', target:10 }
];

const TIER_ORDER: Record<BossTier, number> = { gamma: 1, beta: 2, alpha: 3, titan: 4 };

function speciesMatches(creatureSpecies: string, requiredList: string[]): boolean {
    const cs = (creatureSpecies || '').trim().toLowerCase();
    return requiredList.some(r => r.trim().toLowerCase() === cs);
}

/**
 * Computes which map-boss badges a survivor has earned.
 * A badge is earned when:
 *   - A success-outcome BossRecord exists for this arena, AND
 *   - The survivor owns at least one creature of the required species at the
 *     required tier (or higher), meeting the optional stamina floor.
 */
export function computeMapBossBadges(
    bossRecords: Array<{ bossName: string; mapName?: string|null; outcome: string }>,
    creatureStats: Array<{ species: string; bossTier: BossTier | null; staTotal: number; oxyTotal?: number }>
): Map<string, { earned: boolean; reason?: string }> {
    const out = new Map<string, { earned: boolean; reason?: string }>();
    const wins = new Set(bossRecords.filter(r => r.outcome === 'success').map(r => r.bossName.toLowerCase()));

    for (const boss of MAP_BOSSES) {
        const won = boss.bossMatch
            ? boss.bossMatch.some(m => wins.has(m))
            : Array.from(wins).some(w =>
                w.includes(boss.id) || w.includes(boss.name.toLowerCase().split(' ')[0])
            );
        const requiredOrder = TIER_ORDER[boss.requiredTier];
        const hasQualifier = creatureStats.some(c => {
            if (!c.bossTier) return false;
            if (TIER_ORDER[c.bossTier] < requiredOrder) return false;
            if (!boss.anySpecies && !speciesMatches(c.species, boss.requiredSpecies)) return false;
            if (boss.minStamina != null && c.staTotal < boss.minStamina) return false;
            if (boss.minOxygen != null && (c.oxyTotal ?? 0) < boss.minOxygen) return false;
            return true;
        });
        out.set(boss.id, { earned: won && hasQualifier });
    }
    return out;
}
