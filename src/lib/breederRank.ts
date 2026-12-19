/**
 * Breeder Rank ladder — 8 ranks:
 *  1. Beach Bob         — first Bronze Bloodline
 *  2. Primitive Tamer   — Bronze on 5 species
 *  3. Bloodline Keeper  — first Silver Bloodline
 *  4. Mutation Hunter   — Silver on 5 species
 *  5. Alpha Line        — first Gold Bloodline
 *  6. Element Forged    — Gold on 5 species
 *  7. Ascendant         — first Diamond Bloodline
 *  8. Homo Deus         — Diamond on 5 species
 */
export function computeBreederRank(bloodlineEntries: Array<{ species: string; tier: 'bronze'|'silver'|'gold'|'diamond' }>) {
    // Cumulative: a Gold species has also cleared Bronze and Silver, so it counts
    // toward every lower "X on 5 species" milestone (same rule as Boss Ready).
    const order = { bronze: 1, silver: 2, gold: 3, diamond: 4 } as const;
    const atLeast = (min: number) => new Set(bloodlineEntries.filter(b => order[b.tier] >= min).map(b => b.species));
    const bronzeSpecies  = atLeast(1);
    const silverSpecies  = atLeast(2);
    const goldSpecies    = atLeast(3);
    const diamondSpecies = atLeast(4);

    const ladder = [
        { id: 'beach_bob',       name: 'Beach Bob',       achieved: bronzeSpecies.size  >= 1 },
        { id: 'primitive_tamer', name: 'Primitive Tamer', achieved: bronzeSpecies.size  >= 5 },
        { id: 'bloodline_keeper', name: 'Bloodline Keeper', achieved: silverSpecies.size  >= 1 },
        { id: 'mutation_hunter', name: 'Mutation Hunter', achieved: silverSpecies.size  >= 5 },
        { id: 'alpha_line',      name: 'Alpha Line',      achieved: goldSpecies.size    >= 1 },
        { id: 'element_forged',  name: 'Element Forged',  achieved: goldSpecies.size    >= 5 },
        { id: 'ascendant',       name: 'Ascendant',       achieved: diamondSpecies.size >= 1 },
        { id: 'homo_deus',       name: 'Homo Deus',       achieved: diamondSpecies.size >= 5 }
    ];
    const currentIdx = ladder.reduce((idx, step, i) => (step.achieved ? i : idx), -1);
    const current = currentIdx >= 0 ? ladder[currentIdx] : null;
    const next    = currentIdx + 1 < ladder.length ? ladder[currentIdx + 1] : null;

    // Compute progress to next rank
    let progressLabel = '';
    let progressPct = 0;
    if (next?.id === 'primitive_tamer') {
        progressLabel = `${bronzeSpecies.size} / 5 species with Bronze`;
        progressPct = Math.min(100, (bronzeSpecies.size / 5) * 100);
    } else if (next?.id === 'bloodline_keeper') {
        progressLabel = 'First Silver Bloodline on any species';
        progressPct = silverSpecies.size > 0 ? 100 : 0;
    } else if (next?.id === 'mutation_hunter') {
        progressLabel = `${silverSpecies.size} / 5 species with Silver`;
        progressPct = Math.min(100, (silverSpecies.size / 5) * 100);
    } else if (next?.id === 'alpha_line') {
        progressLabel = 'First Gold Bloodline on any species';
        progressPct = goldSpecies.size > 0 ? 100 : 0;
    } else if (next?.id === 'element_forged') {
        progressLabel = `${goldSpecies.size} / 5 species with Gold`;
        progressPct = Math.min(100, (goldSpecies.size / 5) * 100);
    } else if (next?.id === 'ascendant') {
        progressLabel = 'First Diamond Bloodline on any species';
        progressPct = diamondSpecies.size > 0 ? 100 : 0;
    } else if (next?.id === 'homo_deus') {
        progressLabel = `${diamondSpecies.size} / 5 species with Diamond`;
        progressPct = Math.min(100, (diamondSpecies.size / 5) * 100);
    }

    return { ladder, current, next, progressLabel, progressPct };
}
