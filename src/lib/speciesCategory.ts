// One species → vault group lookup for every page (Specimens, Dossier, Tribe…).
// Data: speciesCategory.json, generated from the species database by scripts/gen-species-category.mjs.
import MAP from './speciesCategory.json';

export type SpeciesGroup = 'combat' | 'flyer' | 'water' | 'mount' | 'resource' | 'utility' | 'boss';
const byLower = new Map(Object.entries(MAP as Record<string, SpeciesGroup>).map(([k, v]) => [k.toLowerCase(), v]));

export function speciesGroup(species: string | null | undefined): SpeciesGroup {
	const s = (species ?? '').trim().toLowerCase();
	return byLower.get(s) ?? 'utility';
}
