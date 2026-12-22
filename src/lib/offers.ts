// Trade offers — one place for the rules, used by the website API and the Discord bot.
import { db } from '$lib/db';
import { notify } from '$lib/notify';
import { canSendTradeOffer } from '$lib/privacy';
import { dmSellerAboutOffer, dmBuyerAboutAnswer, refreshTradeCard } from '$lib/discordBot/trades';

export type OfferInput = {
	offeredCreatureId?: number | null;
	offeredCreatureData?: unknown;
	offeredPrice?: string | null;
	message?: string | null;
};
export type OfferResult = { ok: true; offer: { id: number } } | { ok: false; status: number; error: string };

const clip = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : null) || null;

export async function createOffer(fromUserId: number, tradeId: number, input: OfferInput, via: 'web' | 'discord' = 'web'): Promise<OfferResult> {
	const trade = await db.trade.findUnique({ where: { id: tradeId } });
	if (!trade || trade.status !== 'open') return { ok: false, status: 400, error: 'This listing is no longer open.' };
	if (trade.userId === fromUserId) return { ok: false, status: 400, error: "That's your own listing." };
	if (!(await canSendTradeOffer(fromUserId, trade.userId))) {
		return { ok: false, status: 403, error: "This seller isn't accepting trade offers right now." };
	}
	if (input.offeredCreatureId) {
		const owned = await db.creature.findFirst({ where: { id: input.offeredCreatureId, userId: fromUserId } });
		if (!owned) return { ok: false, status: 403, error: 'You do not own that creature' };
	}
	if (via === 'discord') {
		const dup = await db.offer.findFirst({ where: { tradeId, fromUserId, status: 'pending' }, select: { id: true } });
		if (dup) return { ok: false, status: 409, error: "You already have an offer waiting on this listing. The seller will answer it on TekOS or in Discord." };
	}
	const offer = await db.offer.create({ data: {
		tradeId, fromUserId, toUserId: trade.userId,
		offeredCreatureId: input.offeredCreatureId ?? null,
		offeredCreatureData: (input.offeredCreatureData ?? null) as never,
		offeredPrice: clip(input.offeredPrice, 200),
		message: clip(input.message, 1000)
	} });
	const me = await db.user.findUnique({ where: { id: fromUserId }, select: { nickname: true, discordName: true } });
	const fromName = me?.nickname ?? me?.discordName ?? 'Unknown survivor';
	const cd = (input.offeredCreatureData ?? {}) as Record<string, unknown>;
	await notify(trade.userId, fromUserId, 'trade_offer', { fromName, species: String(cd.species ?? '?'), message: offer.message });
	dmSellerAboutOffer(offer.id).catch(() => {});
	return { ok: true, offer: { id: offer.id } };
}

export async function respondToOffer(sellerId: number, offerId: number, action: 'accept' | 'decline'): Promise<{ ok: true; status: 'accepted' | 'rejected' } | { ok: false; status: number; error: string }> {
	const offer = await db.offer.findFirst({ where: { id: offerId, toUserId: sellerId } });
	if (!offer) return { ok: false, status: 404, error: 'Offer not found.' };
	if (offer.status !== 'pending') return { ok: false, status: 409, error: `This offer was already ${offer.status === 'accepted' ? 'accepted' : 'declined'}.` };
	const status = action === 'accept' ? 'accepted' : 'rejected';
	await db.offer.update({ where: { id: offerId }, data: { status } });
	const me = await db.user.findUnique({ where: { id: sellerId }, select: { nickname: true, discordName: true } });
	const name = me?.nickname ?? me?.discordName ?? 'Unknown survivor';
	if (status === 'accepted') {
		await db.trade.update({ where: { id: offer.tradeId }, data: { status: 'closed' } });
		await notify(offer.fromUserId, sellerId, 'offer_accepted', { acceptedBy: name });
		refreshTradeCard(offer.tradeId).catch(() => {});
	} else {
		await notify(offer.fromUserId, sellerId, 'offer_rejected', { rejectedBy: name });
	}
	dmBuyerAboutAnswer(offerId).catch(() => {});
	return { ok: true, status };
}
