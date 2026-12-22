import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireUser } from '$lib/auth';
import { intParam } from '$lib/params';
import { createOffer } from '$lib/offers';

// Rules live in $lib/offers (shared with the Discord bot's "Make an offer" button).
export const POST: RequestHandler = async ({ params, request, locals }) => {
	const uid = requireUser(locals).id;
	const body = await request.json().catch(() => ({}));
	const r = await createOffer(uid, intParam(params.id), {
		offeredCreatureId: typeof body.offeredCreatureId === 'number' ? body.offeredCreatureId : null,
		offeredCreatureData: body.offeredCreatureData ?? null,
		offeredPrice: body.offeredPrice ?? null,
		message: body.message ?? null
	});
	if (!r.ok) return json({ error: r.error }, { status: r.status });
	return json(r.offer, { status: 201 });
};
