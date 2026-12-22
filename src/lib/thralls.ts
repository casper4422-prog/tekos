// Thralls: the species list shows one "Thrall"; the type (Archer, Warden…) is picked in its own menu.
// Each type is its own species entry ("Thrall Archer"), so the Dex, badges and filters work as usual.
export const isThrall = (species: string) => /^thrall(\s|$)/i.test(species.trim());

/** Species list for the Add/Edit suggestions, without the individual Thrall types. */
export const withoutThrallTypes = (list: string[]) => list.filter((s) => !s.startsWith('Thrall '));

/** The types a player can own, from the vault species list. */
export const thrallTypes = (list: string[]) => list.filter((s) => s.startsWith('Thrall ')).map((s) => s.slice(7));
