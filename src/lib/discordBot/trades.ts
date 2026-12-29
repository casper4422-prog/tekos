// Marketplace ↔ Discord: trade cards in the trade channel, and offer DMs with Accept / Decline.
//  - Card: posted when a listing is created (env DISCORD_TRADE_CHANNEL_ID). Message id saved in
//    trade.metadata.discordCard so the card can be marked closed later.
//  - DMs: seller gets each new offer with buttons; buyer gets the answer. Off per user with
//    Settings → Integrations → "Trade offer DMs" (settings.integrations.discordEvents.offerDm = false).
import type { Prisma } from '@prisma/client';
import { env } from '$env/dynamic/private';
import { db } from '$lib/db';
import { botApi, botConfigured, sendDM, siteUrl } from './api';
import { clean, statBlock, COLORS, linkButton, button, row } from './embeds';
import type { Stats } from '$lib/badges';

type Meta = Record<string, unknown> & { discordCard?: { channelId: string; messageId: string } };

function describe(trade: { listingType: string; creatureData: unknown; metadata: unknown; wanted: string | null; price: string | null }) {
	const meta = (trade.metadata ?? {}) as Meta;
	const cd = (trade.creatureData ?? null) as Record<string, unknown> | null;
	const buying = meta.direction === 'buy';
	const what = cd?.species
		? `${cd.name ? `"${clean(cd.name, 50)}" ` : ''}${clean(cd.species, 50)}${cd.level ? ` · Lvl ${Number(cd.level)}` : ''}`
		: clean(meta.item ?? meta.wantedSpecies ?? trade.listingType, 80);
	return { buying, what, cd, meta };
}

function cardMessage(trade: { id: number; status: string; listingType: string; creatureData: unknown; metadata: unknown; wanted: string | null; price: string | null }, sellerName: string) {
	const { buying, what, cd } = describe(trade);
	const open = trade.status === 'open';
	const fields: Array<{ name: string; value: string; inline?: boolean }> = [];
	if (trade.price) fields.push({ name: buying ? 'Paying' : 'Price', value: clean(trade.price, 200), inline: true });
	if (trade.wanted) fields.push({ name: buying ? 'Details' : 'Wants', value: clean(trade.wanted, 300), inline: true });
	return {
		embeds: [{
			title: `${buying ? '🛒 Looking for' : '💱 For trade'}: ${what}`,
			description: (cd?.baseStats ? statBlock(cd.baseStats as Stats, cd.mutations as Stats) : '') + (open ? '' : '\n**This listing is closed.**'),
			color: open ? (buying ? COLORS.amber : COLORS.green) : COLORS.grey,
			fields,
			footer: { text: `Listed by ${clean(sellerName, 40)} on TekOS` }
		}],
		components: [row(button(open ? 'Make an offer' : 'Closed', `tm:${trade.id}`, 1, !open))],
		allowed_mentions: { parse: [] }
	};
}

async function sellerName(userId: number) {
	const u = await db.user.findUnique({ where: { id: userId }, select: { nickname: true, discordName: true } });
	return u?.nickname ?? u?.discordName ?? 'a survivor';
}

type Listing = Parameters<typeof cardMessage>[0];
/** The listing's card on its own, for /market. */
export const listingEmbed = (trade: Listing, seller: string) => cardMessage(trade, seller).embeds[0];

/** Post a new listing to the community trade channel. */
export async function postTradeCard(tradeId: number): Promise<void> {
	if (!botConfigured() || !env.DISCORD_TRADE_CHANNEL_ID) return;
	const trade = await db.trade.findUnique({ where: { id: tradeId } });
	if (!trade) return;
	const res = await botApi<{ id: string; channel_id: string }>('POST', `/channels/${env.DISCORD_TRADE_CHANNEL_ID}/messages`, cardMessage(trade, await sellerName(trade.userId)));
	if (!res.ok || !res.data?.id) return;
	const meta = (trade.metadata ?? {}) as Meta;
	await db.trade.update({ where: { id: tradeId }, data: { metadata: { ...meta, discordCard: { channelId: res.data.channel_id, messageId: res.data.id } } as Prisma.InputJsonValue } });
}

/** Re-render a posted card (e.g. after the listing closes). */
export async function refreshTradeCard(tradeId: number, override?: { status: string }): Promise<void> {
	if (!botConfigured()) return;
	const trade = await db.trade.findUnique({ where: { id: tradeId } });
	const card = (trade?.metadata as Meta | null)?.discordCard;
	if (!trade || !card) return;
	await botApi('PATCH', `/channels/${card.channelId}/messages/${card.messageId}`, cardMessage({ ...trade, ...override }, await sellerName(trade.userId)));
}

async function wantsOfferDms(userId: number): Promise<string | null> {
	const u = await db.user.findUnique({ where: { id: userId }, select: { discordId: true, settings: true } });
	if (!u?.discordId) return null;
	const ev = ((u.settings as Record<string, unknown> | null)?.integrations as Record<string, unknown> | undefined)?.discordEvents as Record<string, unknown> | undefined;
	return ev?.offerDm === false ? null : u.discordId;
}

function offerText(o: { offeredPrice: string | null; message: string | null; offeredCreatureData: unknown }) {
	const cd = (o.offeredCreatureData ?? null) as Record<string, unknown> | null;
	const bits: string[] = [];
	if (cd?.species) bits.push(`Offering **${cd.name ? `"${clean(cd.name, 40)}" ` : ''}${clean(cd.species, 40)}**`);
	if (o.offeredPrice) bits.push(`Offer: ${clean(o.offeredPrice, 200)}`);
	if (o.message) bits.push(`> ${clean(o.message, 500)}`);
	return bits.join('\n') || '_No message._';
}

/** DM the seller a new offer with Accept / Decline buttons. */
export async function dmSellerAboutOffer(offerId: number): Promise<void> {
	if (!botConfigured()) return;
	const o = await db.offer.findUnique({ where: { id: offerId }, include: { trade: true, fromUser: { select: { nickname: true, discordName: true } } } });
	if (!o) return;
	const to = await wantsOfferDms(o.toUserId);
	if (!to) return;
	const { what } = describe(o.trade);
	await sendDM(to, {
		embeds: [{
			title: `New offer on ${what}`,
			description: `From **${clean(o.fromUser.nickname ?? o.fromUser.discordName ?? 'a survivor', 40)}**\n${offerText(o)}`,
			color: COLORS.blue,
			footer: { text: 'Turn these DMs off in TekOS → Settings → Integrations' }
		}],
		components: [row(button('Accept', `oa:${o.id}`, 3), button('Decline', `od:${o.id}`, 4), linkButton('Open on TekOS', `${siteUrl()}/marketplace?tab=offers`))]
	});
}

/** DM the buyer when the seller answers. */
export async function dmBuyerAboutAnswer(offerId: number): Promise<void> {
	if (!botConfigured()) return;
	const o = await db.offer.findUnique({ where: { id: offerId }, include: { trade: true, toUser: { select: { nickname: true, discordName: true } } } });
	if (!o || o.status === 'pending') return;
	const to = await wantsOfferDms(o.fromUserId);
	if (!to) return;
	const { what } = describe(o.trade);
	const yes = o.status === 'accepted';
	await sendDM(to, {
		embeds: [{
			title: yes ? `✅ Offer accepted: ${what}` : `Offer declined: ${what}`,
			description: yes
				? `**${clean(o.toUser.nickname ?? o.toUser.discordName ?? 'The seller', 40)}** accepted your offer. Message them on TekOS to arrange the trade in game.`
				: `**${clean(o.toUser.nickname ?? o.toUser.discordName ?? 'The seller', 40)}** passed on this one.`,
			color: yes ? COLORS.green : COLORS.grey
		}],
		components: [row(linkButton(yes ? 'Message them' : 'Browse the Marketplace', `${siteUrl()}/${yes ? 'messages' : 'marketplace'}`))]
	});
}
