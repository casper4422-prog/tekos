import type { PageServerLoad } from './$types';
import { redirect } from '@sveltejs/kit';
import { db } from '$lib/db';

// Breeding planner works only on the signed-in user's own vault.
export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user) redirect(302, '/login');
	const rows = await db.creature.findMany({ where: { userId: locals.user.id }, select: { id: true, data: true } });
	const tames = rows.map(r => {
		const d = (r.data ?? {}) as Record<string, unknown>;
		return {
			id: r.id,
			name: String(d.name ?? 'Unnamed'),
			species: String(d.species ?? ''),
			gender: String(d.gender ?? ''),
			baseStats: (d.baseStats as Record<string, number>) ?? {},
			mutations: (d.mutations as Record<string, number>) ?? {}
		};
	}).filter(t => t.species && /^(m|f)/i.test(t.gender));
	return { tames };
};
