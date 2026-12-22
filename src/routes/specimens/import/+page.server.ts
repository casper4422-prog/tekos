import type { PageServerLoad } from './$types';
import { redirect } from '@sveltejs/kit';
import { db } from '$lib/db';
import { dupKey, type StatBlock } from '$lib/import/vaultImport';

// The import page only needs fingerprints of what's already in the vault, to flag duplicates.
export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user) redirect(302, '/login');
	const rows = await db.creature.findMany({ where: { userId: locals.user.id }, select: { data: true } });
	const existing = rows.map(r => {
		const d = (r.data ?? {}) as Record<string, unknown>;
		return dupKey(String(d.species ?? ''), String(d.name ?? ''), (d.baseStats as StatBlock) ?? {});
	});
	return { existing, vaultSize: rows.length };
};
