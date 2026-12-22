import { respondToOffer } from '$lib/offers';
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db } from '$lib/db';
import { notify } from '$lib/notify';
import { requireUser } from '$lib/auth';

export const GET: RequestHandler = async ({ locals }) => {
	const uid = requireUser(locals).id;
	const offers = await db.offer.findMany({
		where: { OR: [{ fromUserId: uid }, { toUserId: uid }] },
		orderBy: { createdAt: 'desc' },
		include: {
			trade: { include: { user: { select: { nickname:true } } } },
			fromUser: { select: { id:true, nickname:true } }
		}
	});
	return json(offers);
};

export const PUT: RequestHandler = async ({ request, locals }) => {
	const uid = requireUser(locals).id;
	const { offerId, action } = await request.json();
	const r = await respondToOffer(uid, Number(offerId), action === 'accept' ? 'accept' : 'decline');
	if (!r.ok) return json({ error: r.error }, { status: r.status });
	return json({ ok: true });
};
