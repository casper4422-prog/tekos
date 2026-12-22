/**
 * Badge computation — derives TekOS badges from a creature's stats.
 *
 * Domestic levels (added 2026-12): points the player spent after taming.
 * Stored on creature.data.domestic (same key shape as baseStats/mutations).
 * They count toward Boss Ready, Specialist Roles and Underdog — NOT Prize
 * Bloodline, which is base (wild) stats only. Missing = 0.
 *
 * IMPORTANT — Mutation math (changed 2026-05):
 *   The `mutations` field holds the TOTAL mutation LEVELS for each stat,
 *   not the count of mutation events. Survivors enter this manually based
 *   on what their UI shows. So the total is a simple addition:
 *       total = base + mutationLevels + domesticLevels  (no ×2 multiplier)
 *   Example: Rex with base HP 70 and 10 mutation levels → 80 total HP.
 *
 * Four systems:
 *  1. Prize Bloodline — base stats only (no mutations, no domestic levels),
 *     min of HP/STA/FOOD/WGT/MEL: Bronze 45 / Silver 50 / Gold 55 / Diamond 60
 *  2. Boss Ready — total = base + mutation levels, requires HP AND MEL:
 *     Gamma 75 / Beta 100 / Alpha 125 / Titan 150
 *  3. Specialist Roles (total = base + mutation levels, ASA stats only):
 *     Tank:       HP ≥ 175/200/225          (Standard/Elite/Apex)
 *     DPS:        MEL ≥ 175/200/225
 *     Bruiser:    HP ≥ 125/150/175 AND WGT ≥ 125/150/175
 *     Vanguard:   HP ≥ 100/125/150 AND STA ≥ 125/150/175
 *     Packmaster: WGT ≥ 175/200/225
 *     Endurance:  OXY ≥ 150/175/200/225
 *  4. Underdog (non-meta species, total = base + mutation levels):
 *     Champion 90 / Hero 115 / Legend 140 / Titan 160
 */

export type Stats = Record<string, number>;

export type BloodlineTier  = 'diamond' | 'gold' | 'silver' | 'bronze' | null;
export type BossTier       = 'titan' | 'alpha' | 'beta' | 'gamma' | null;
export type RoleKey        = 'tank' | 'dps' | 'bruiser' | 'vanguard' | 'packmaster' | 'endurance';
export type RoleTier       = 'legendary' | 'apex' | 'elite' | 'standard';
export type UnderdogTier   = 'titan' | 'legend' | 'hero' | 'champion' | null;
export type UnderdogCategory = 'heavy' | 'tank' | 'aerial' | 'aquatic' | null;

export type CreatureBadges = {
    bloodline: BloodlineTier;
    bossReady: BossTier;
    roles:     Partial<Record<RoleKey, RoleTier>>;
    underdog:  UnderdogTier;
};

// Species already considered "boss meta" — excluded from Underdog system.
export const UNDERDOG_META_EXCLUDE = new Set<string>([
    'Rex','Giga','Giganotosaurus','Carcharo','Carcharodontosaurus','Therizino','Therizinosaurus',
    'Deinonychus','Megatherium','Yutyrannus','Daeodon','Woolly Rhino','Wooly Rhino','Shadowmane',
    'Reaper','Reaper King','Reaper Queen','Rock Drake','Megalosaurus','Spino','Spinosaurus',
    'Allosaurus','Baryonyx','Velonasaur','Managarmr'
]);

// Underdog categories — non-meta species grouped by combat archetype.
export const UNDERDOG_CATEGORIES: Record<UnderdogCategory & string, { label: string; icon: string; species: string[] }> = {
    heavy: {
        label: 'Heavy Hitters',
        icon: '⚔',
        species: ['Carnotaurus','Sarcosuchus','Kaprosuchus','Direwolf','Sabertooth','Thylacoleo','Ravager','Raptor','Terror Bird','Megalania','Arthropluera','Mantis','Pachyrhinosaurus','Stegosaurus','Kentrosaurus',
                  // legacy short names (older saves)
                  'Carno','Sarco','Kapro','Pachyrhino','Stego','Kentro']
    },
    tank: {
        label: 'Tank Surprises',
        icon: '🛡',
        species: ['Diplodocus','Brontosaurus','Paraceratherium','Carbonemys','Doedicurus','Ankylosaurus','Pachycephalosaurus','Triceratops','Mammoth','Chalicotherium','Gigantopithecus','Dire Bear',
                  'Diplo','Bronto','Paracer','Ankylo','Pachy','Trike','Chalico','Direbear']
    },
    aerial: {
        label: 'Aerial Underdogs',
        icon: '✈',
        species: ['Argentavis','Pteranodon','Tapejara','Griffin','Snow Owl','Tropeognathus','Phoenix','Fire Wyvern','Lightning Wyvern','Poison Wyvern','Ice Wyvern','Crystal Wyvern','Ember Crystal Wyvern','Tropical Crystal Wyvern','Blood Crystal Wyvern','Crystal Wyvern Ember','Crystal Wyvern Tropical','Crystal Wyvern Blood',
                  'Argent','Wyvern']
    },
    aquatic: {
        label: 'Aquatic Warriors',
        icon: '≋',
        species: ['Dunkleosteus','Anglerfish','Electrophorus','Ichthyosaurus','Megalodon','Plesiosaur','Diplocaulus','Beelzebufo',
                  'Plesiosaurus']
    }
};

export function underdogCategoryFor(species: string): UnderdogCategory {
    const s = (species || '').toLowerCase();
    for (const key of Object.keys(UNDERDOG_CATEGORIES) as Array<keyof typeof UNDERDOG_CATEGORIES>) {
        if (UNDERDOG_CATEGORIES[key].species.some(sp => sp.toLowerCase() === s)) return key;
    }
    return null;
}

function n(s: Stats | undefined, k: string) {
    if (!s) return 0;
    return s[k] ?? s[k.toLowerCase()] ?? 0;
}

export function getStat(s: Stats | undefined, key: 'HP'|'STA'|'OXY'|'FOOD'|'WGT'|'MEL'|'CRA'|'SPD'): number {
    if (!s) return 0;
    const aliases: Record<string, string[]> = {
        HP:   ['HP', 'Health', 'health'],
        STA:  ['STA', 'Stamina', 'stamina'],
        OXY:  ['OXY', 'Oxygen', 'oxygen'],
        FOOD: ['FOOD', 'Food', 'food'],
        WGT:  ['WGT', 'Weight', 'weight'],
        MEL:  ['MEL', 'Melee', 'melee'],
        CRA:  ['CRA', 'Crafting', 'crafting', 'CraftingSpeed'],
        SPD:  ['SPD', 'Speed', 'speed', 'MovementSpeed']
    };
    for (const a of aliases[key]) {
        const v = s[a];
        if (typeof v === 'number') return v;
    }
    return 0;
}

function totalStat(base: Stats | undefined, mut: Stats | undefined, dom: Stats | undefined, key: Parameters<typeof getStat>[1]) {
    return getStat(base, key) + getStat(mut, key) + getStat(dom, key);
}

/** Total points for a stat as the badge systems count it: base + mutations + domestic. */
export function badgeTotal(base: Stats | undefined, mut: Stats | undefined, dom: Stats | undefined, key: Parameters<typeof getStat>[1]): number {
    return totalStat(base, mut, dom, key);
}

// Specialist role tier thresholds — each role checked highest-to-lowest, first match wins.
const ROLE_DEFS: Array<{
    key: RoleKey;
    tiers: Array<{ tier: RoleTier; reqs: Array<{ stat: Parameters<typeof getStat>[1]; min: number }> }>;
}> = [
    {
        key: 'tank',
        tiers: [
            { tier: 'legendary', reqs: [{ stat: 'HP', min: 250 }] },
            { tier: 'apex',      reqs: [{ stat: 'HP', min: 225 }] },
            { tier: 'elite',     reqs: [{ stat: 'HP', min: 200 }] },
            { tier: 'standard',  reqs: [{ stat: 'HP', min: 175 }] },
        ]
    },
    {
        key: 'dps',
        tiers: [
            { tier: 'legendary', reqs: [{ stat: 'MEL', min: 250 }] },
            { tier: 'apex',      reqs: [{ stat: 'MEL', min: 225 }] },
            { tier: 'elite',     reqs: [{ stat: 'MEL', min: 200 }] },
            { tier: 'standard',  reqs: [{ stat: 'MEL', min: 175 }] },
        ]
    },
    {
        key: 'bruiser',
        tiers: [
            { tier: 'legendary', reqs: [{ stat: 'HP', min: 200 }, { stat: 'WGT', min: 200 }] },
            { tier: 'apex',      reqs: [{ stat: 'HP', min: 175 }, { stat: 'WGT', min: 175 }] },
            { tier: 'elite',     reqs: [{ stat: 'HP', min: 150 }, { stat: 'WGT', min: 150 }] },
            { tier: 'standard',  reqs: [{ stat: 'HP', min: 125 }, { stat: 'WGT', min: 125 }] },
        ]
    },
    {
        key: 'vanguard',
        tiers: [
            { tier: 'legendary', reqs: [{ stat: 'HP', min: 175 }, { stat: 'STA', min: 200 }] },
            { tier: 'apex',      reqs: [{ stat: 'HP', min: 150 }, { stat: 'STA', min: 175 }] },
            { tier: 'elite',     reqs: [{ stat: 'HP', min: 125 }, { stat: 'STA', min: 150 }] },
            { tier: 'standard',  reqs: [{ stat: 'HP', min: 100 }, { stat: 'STA', min: 125 }] },
        ]
    },
    {
        key: 'packmaster',
        tiers: [
            { tier: 'legendary', reqs: [{ stat: 'WGT', min: 250 }] },
            { tier: 'apex',      reqs: [{ stat: 'WGT', min: 225 }] },
            { tier: 'elite',     reqs: [{ stat: 'WGT', min: 200 }] },
            { tier: 'standard',  reqs: [{ stat: 'WGT', min: 175 }] },
        ]
    },
    {
        key: 'endurance',
        tiers: [
            { tier: 'legendary', reqs: [{ stat: 'OXY', min: 225 }] },
            { tier: 'apex',      reqs: [{ stat: 'OXY', min: 200 }] },
            { tier: 'elite',     reqs: [{ stat: 'OXY', min: 175 }] },
            { tier: 'standard',  reqs: [{ stat: 'OXY', min: 150 }] },
        ]
    },
];

export function computeBadges(base: Stats | undefined, mut: Stats | undefined, species?: string, dom?: Stats): CreatureBadges {
    // Bloodline (base only)
    const minCore = Math.min(
        getStat(base, 'HP'),
        getStat(base, 'STA'),
        getStat(base, 'FOOD'),
        getStat(base, 'WGT'),
        getStat(base, 'MEL')
    );
    let bloodline: BloodlineTier = null;
    if (minCore >= 60) bloodline = 'diamond';
    else if (minCore >= 55) bloodline = 'gold';
    else if (minCore >= 50) bloodline = 'silver';
    else if (minCore >= 45) bloodline = 'bronze';

    // Boss Ready (total = base + mutation + domestic levels, BOTH HP and MEL must meet threshold)
    const tHP  = totalStat(base, mut, dom, 'HP');
    const tMEL = totalStat(base, mut, dom, 'MEL');
    const tWGT = totalStat(base, mut, dom, 'WGT');
    const tSTA = totalStat(base, mut, dom, 'STA');
    const minBoss = Math.min(tHP, tMEL);
    let bossReady: BossTier = null;
    if (minBoss >= 150) bossReady = 'titan';
    else if (minBoss >= 125) bossReady = 'alpha';
    else if (minBoss >= 100) bossReady = 'beta';
    else if (minBoss >= 75)  bossReady = 'gamma';

    // Specialist Roles — each role returns highest tier met, or undefined if none
    const statCache: Partial<Record<Parameters<typeof getStat>[1], number>> = {
        HP: tHP, MEL: tMEL, WGT: tWGT, STA: tSTA
    };
    function getTotal(stat: Parameters<typeof getStat>[1]): number {
        if (stat in statCache) return statCache[stat]!;
        const v = totalStat(base, mut, dom, stat);
        statCache[stat] = v;
        return v;
    }
    const roles: Partial<Record<RoleKey, RoleTier>> = {};
    for (const roleDef of ROLE_DEFS) {
        for (const { tier, reqs } of roleDef.tiers) {
            if (reqs.every(r => getTotal(r.stat) >= r.min)) {
                roles[roleDef.key] = tier;
                break; // highest tier matched first
            }
        }
    }

    // Underdog (non-meta species only) — HP AND MEL both meet threshold
    let underdog: UnderdogTier = null;
    if (species && !UNDERDOG_META_EXCLUDE.has(species) && underdogCategoryFor(species)) {
        const u = Math.min(tHP, tMEL);
        if (u >= 160) underdog = 'titan';
        else if (u >= 140) underdog = 'legend';
        else if (u >= 115) underdog = 'hero';
        else if (u >= 90)  underdog = 'champion';
    }

    return { bloodline, bossReady, roles, underdog };
}

/** Total badge count for a single creature (across all systems). */
export function badgeCountForCreature(base: Stats | undefined, mut: Stats | undefined, species?: string, dom?: Stats): number {
    const b = computeBadges(base, mut, species, dom);
    return (b.bloodline ? 1 : 0) + (b.bossReady ? 1 : 0) + Object.keys(b.roles).length + (b.underdog ? 1 : 0);
}

/** Aggregate badge count across a Vault — counts UNIQUE badge x species combinations,
 * since the Badge Wall shows one entry per badge+species earned. */
export function aggregateBadgesByCategory(creatures: Array<{ species: string; baseStats?: Stats; mutations?: Stats; domestic?: Stats }>) {
    const bloodline = new Map<string, BloodlineTier>();
    const bossReady = new Map<string, BossTier>();
    // roles: species → roleKey → highest tier
    const rolesMap  = new Map<string, Partial<Record<RoleKey, RoleTier>>>();
    const underdog  = new Map<string, UnderdogTier>();

    const bloodlineOrder = { bronze: 1, silver: 2, gold: 3, diamond: 4 } as const;
    const bossOrder      = { gamma: 1, beta: 2, alpha: 3, titan: 4 } as const;
    const underdogOrder  = { champion: 1, hero: 2, legend: 3, titan: 4 } as const;
    const roleTierOrder  = { standard: 1, elite: 2, apex: 3, legendary: 4 } as const;

    for (const c of creatures) {
        const b = computeBadges(c.baseStats, c.mutations, c.species, c.domestic);
        const sp = c.species || 'Unknown';

        if (b.bloodline) {
            const cur = bloodline.get(sp);
            if (!cur || bloodlineOrder[b.bloodline] > bloodlineOrder[cur as keyof typeof bloodlineOrder]) bloodline.set(sp, b.bloodline);
        }
        if (b.bossReady) {
            const cur = bossReady.get(sp);
            if (!cur || bossOrder[b.bossReady] > bossOrder[cur as keyof typeof bossOrder]) bossReady.set(sp, b.bossReady);
        }
        if (b.underdog) {
            const cur = underdog.get(sp);
            if (!cur || underdogOrder[b.underdog] > underdogOrder[cur as keyof typeof underdogOrder]) underdog.set(sp, b.underdog);
        }
        for (const [roleKey, roleTier] of Object.entries(b.roles) as Array<[RoleKey, RoleTier]>) {
            if (!rolesMap.has(sp)) rolesMap.set(sp, {});
            const cur = rolesMap.get(sp)![roleKey];
            if (!cur || roleTierOrder[roleTier] > roleTierOrder[cur]) {
                rolesMap.get(sp)![roleKey] = roleTier;
            }
        }
    }

    return {
        bloodline: Array.from(bloodline.entries()).map(([species, tier]) => ({ species, tier })),
        bossReady: Array.from(bossReady.entries()).map(([species, tier]) => ({ species, tier })),
        underdog:  Array.from(underdog.entries()).map(([species, tier]) => ({ species, tier })),
        roles: Array.from(rolesMap.entries()).flatMap(([species, tiersByRole]) =>
            (Object.entries(tiersByRole) as Array<[RoleKey, RoleTier]>).map(([role, tier]) => ({ species, role, tier }))
        )
    };
}

/** Per-creature badge count across a Vault (returns map of creature id-key -> count). */
export function badgeCountByCreature(creatures: Array<{ id: number|string; species?: string; baseStats?: Stats; mutations?: Stats; domestic?: Stats }>) {
    const out = new Map<number|string, number>();
    for (const c of creatures) {
        out.set(c.id, badgeCountForCreature(c.baseStats, c.mutations, c.species, c.domestic));
    }
    return out;
}

/** Exported role definitions for use in the UI. */
export { ROLE_DEFS };

// ── Progress toward the NEXT tier of each track ─────────────────────────
// Uses exactly the same rules as computeBadges above. Each track lists the
// stats that still fall short, so the UI can say "Melee 112 / 125 → Alpha Ready".
export type ProgressNeed = { stat: string; have: number; need: number };
export type BadgeProgress = {
    track: 'boss' | 'bloodline' | 'underdog';
    label: string;            // 'Boss Ready' | 'Bloodline' | 'Underdog'
    current: string | null;   // e.g. 'Beta Ready', null if none yet
    next: string | null;      // e.g. 'Alpha Ready', null when maxed
    pct: number;              // 0–100 toward `next` (100 when maxed)
    needs: ProgressNeed[];    // stats below the next threshold (empty when maxed)
    note?: string;            // e.g. 'Base stats only — mutations don't count'
};

const STAT_NAMES: Record<string, string> = { HP: 'Health', STA: 'Stamina', FOOD: 'Food', WGT: 'Weight', MEL: 'Melee' };

function ladder(
    track: BadgeProgress['track'], label: string,
    steps: Array<{ min: number; name: string }>,           // ascending
    values: Array<{ stat: string; v: number }>,
    note?: string
): BadgeProgress {
    const low = Math.min(...values.map(x => x.v));
    let curIdx = -1;
    steps.forEach((s, i) => { if (low >= s.min) curIdx = i; });
    const current = curIdx >= 0 ? steps[curIdx].name : null;
    const nextStep = steps[curIdx + 1];
    if (!nextStep) return { track, label, current, next: null, pct: 100, needs: [], note };
    const needs = values.filter(x => x.v < nextStep.min).map(x => ({ stat: STAT_NAMES[x.stat] ?? x.stat, have: x.v, need: nextStep.min }));
    const floor = curIdx >= 0 ? steps[curIdx].min : 0;
    const pct = Math.max(0, Math.min(99, Math.round(((low - floor) / (nextStep.min - floor)) * 100)));
    return { track, label, current, next: nextStep.name, pct, needs, note };
}

export function badgeProgress(base: Stats | undefined, mut: Stats | undefined, species?: string, dom?: Stats): BadgeProgress[] {
    const out: BadgeProgress[] = [];
    const tHP = totalStat(base, mut, dom, 'HP');
    const tMEL = totalStat(base, mut, dom, 'MEL');

    out.push(ladder('boss', 'Boss Ready',
        [{ min: 75, name: 'Gamma Ready' }, { min: 100, name: 'Beta Ready' }, { min: 125, name: 'Alpha Ready' }, { min: 150, name: 'Titan Ready' }],
        [{ stat: 'HP', v: tHP }, { stat: 'MEL', v: tMEL }],
        'Health and Melee totals, including mutations and domestic levels'));

    out.push(ladder('bloodline', 'Bloodline',
        [{ min: 45, name: 'Bronze Bloodline' }, { min: 50, name: 'Silver Bloodline' }, { min: 55, name: 'Gold Bloodline' }, { min: 60, name: 'Diamond Bloodline' }],
        (['HP', 'STA', 'FOOD', 'WGT', 'MEL'] as const).map(k => ({ stat: k, v: getStat(base, k) })),
        'Wild base points only — mutations and domestic levels don\'t count'));

    if (species && !UNDERDOG_META_EXCLUDE.has(species) && underdogCategoryFor(species)) {
        out.push(ladder('underdog', 'Underdog',
            [{ min: 90, name: 'Underdog Champion' }, { min: 115, name: 'Underdog Hero' }, { min: 140, name: 'Underdog Legend' }, { min: 160, name: 'Underdog Titan' }],
            [{ stat: 'HP', v: tHP }, { stat: 'MEL', v: tMEL }],
            'Health and Melee totals, for non-meta species'));
    }
    return out;
}
