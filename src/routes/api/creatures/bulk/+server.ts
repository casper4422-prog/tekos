import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import type { Prisma } from '@prisma/client';
import { db } from '$lib/db';
import { requireUser } from '$lib/auth';
import SPECIES from '$lib/import/tekosSpecies.json';
import { counterOf } from '$lib/import/vaultImport';

// POST /api/creatures/bulk — saves rows from /specimens/import (ASB library or pasted sheet).
// Body: { creatures: [{ name, species, gender, level, baseStats, mutations, domestic, owner?, notes? }] }
// Every field is rebuilt from scratch here, so nothing unexpected reaches the DB.
// The page sends 250 at a time; the vault is capped so one account can't flood the DB.

const SPECIES_SET = new Set(SPECIES as string[]);
const STAT_KEYS = ['Health', 'Stamina', 'Oxygen', 'Food', 'Weight', 'Melee', 'Speed', 'Crafting'] as const;
const MAX_PER_REQUEST = 250;
const MAX_VAULT = 20000;

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const lvl = (v: unknown) => {
	const n = Math.trunc(Number(v));
	return Number.isFinite(n) && n > 0 ? Math.min(n, 1000) : 0;
};
function stats(v: unknown): Record<string, number> {
	const src = v && typeof v === 'object' ? (v as Record<string, unknown>) : {};
	const out: Record<string, number> = {};
	for (const k of STAT_KEYS) out[k] = lvl(src[k]);
	return out;
}

export const POST: RequestHandler = async ({ request, locals }) => {
	const uid = requireUser(locals).id;
	const body = await request.json().catch(() => null);
	const rows = body && Array.isArray(body.creatures) ? (body.creatures as unknown[]) : null;
	if (!rows || rows.length === 0) return json({ error: 'Nothing to import.' }, { status: 400 });
	if (rows.length > MAX_PER_REQUEST) return json({ error: `Send at most ${MAX_PER_REQUEST} at a time.` }, { status: 400 });

	const have = await db.creature.count({ where: { userId: uid } });
	if (have + rows.length > MAX_VAULT) {
		return json({ error: `Vaults are limited to ${MAX_VAULT.toLocaleString()} tames (you have ${have.toLocaleString()}).` }, { status: 400 });
	}

	const data: Prisma.CreatureCreateManyInput[] = [];
	let skipped = 0;
	for (const r of rows) {
		if (!r || typeof r !== 'object') { skipped++; continue; }
		const c = r as Record<string, unknown>;
		const species = str(c.species, 80);
		if (!SPECIES_SET.has(species)) { skipped++; continue; }
		const baseStats = stats(c.baseStats), mutations = stats(c.mutations), domestic = stats(c.domestic);
		const sum = (s: Record<string, number>) => Object.values(s).reduce((a, b) => a + b, 0);
		const gender = c.gender === 'Male' || c.gender === 'Female' ? c.gender : 'Unknown';
		const level = lvl(c.level) || 1 + sum(baseStats) + sum(mutations) + sum(domestic);
		const notes = str(c.notes, 2000);
		const owner = str(c.owner, 80);
		const mM = counterOf(c.mutsMaternal), mP = counterOf(c.mutsPaternal), mT = counterOf(c.mutsTotal);
		data.push({
			userId: uid,
			data: {
				name: str(c.name, 80) || 'Unnamed',
				species,
				level: Math.min(level, 5000),
				gender,
				baseStats, mutations, domestic,
				...(notes ? { notes } : {}),
				...(owner ? { owner } : {}),
				...(mM !== undefined ? { mutationsMaternal: mM } : {}),
				...(mP !== undefined ? { mutationsPaternal: mP } : {}),
				...(mM === undefined && mP === undefined && mT !== undefined ? { mutationsTotal: mT } : {}),
				importedFrom: c.source === 'asb' ? 'asb' : 'sheet'
			}
		});
	}
	if (data.length === 0) return json({ error: 'None of those rows had a known species.', inserted: 0, skipped }, { status: 400 });

	const res = await db.creature.createMany({ data });
	return json({ ok: true, inserted: res.count, skipped });
};
