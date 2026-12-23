import type { PageServerLoad } from './$types';
import { db } from '$lib/db';
import { TRIBE_PUBLIC_SELECT } from '$lib/tribePublic';

/** The tribe's own war rooms plus Overseer rooms its members scheduled, soonest first.
 *  A fight stays listed as LIVE for 3 hours. */
async function upcomingFights(tribeId: number, memberIds: number[]) {
	const since = { gte: new Date(Date.now() - 3 * 3_600_000) };
	const createdBy = { select: { id: true, nickname: true, discordName: true } };
	const [own, rooms] = await Promise.all([
		db.warRoom.findMany({ where: { tribeId, status: { in: ['scheduled', 'in_progress'] }, scheduledAt: since }, include: { createdBy } }),
		db.arenaSession.findMany({
			where: { creatorUserId: { in: memberIds }, status: 'open', scheduledAt: since },
			select: { id: true, bossName: true, difficulty: true, scheduledAt: true, status: true, creator: createdBy }
		})
	]);
	return [
		...own,
		...rooms.map(({ creator, ...r }) => ({ ...r, roomId: r.id, scheduledAt: r.scheduledAt!, notes: `Opened by ${creator.nickname ?? creator.discordName ?? 'a tribemate'} in the Overseer`, createdBy: creator }))
	].sort((a, b) => a.scheduledAt.getTime() - b.scheduledAt.getTime());
}

export const load: PageServerLoad = async ({ locals }) => {
	const uid = locals.user!.id;

	const membership = await db.tribeMembership.findFirst({
		where: { userId: uid },
		include: {
			tribe: {
				include: {
					members: {
						include: { user: { select: { id:true, nickname:true, discordName:true, lastSeen:true } } },
						orderBy: { role: 'asc' }
					},
					creatures: { include: { creator: { select: { id:true, nickname:true, discordName:true } } }, orderBy: { createdAt: 'desc' } },
					joinRequests: {
						where: { status: 'pending' },
						include: { user: { select: { id:true, nickname:true, discordName:true } } }
					}
				}
			}
		}
	});

	let activity: unknown[] = [];
	let warRooms: unknown[] = [];
	if (membership) {
		const tribeId = membership.tribe.id;
		[activity, warRooms] = await Promise.all([
			db.tribalActivity.findMany({
				where: { tribeId },
				orderBy: { createdAt: 'desc' },
				take: 30,
				include: { user: { select: { id:true, nickname:true, discordName:true } } }
			}),
			upcomingFights(tribeId, membership.tribe.members.map(m => m.userId))
		]);
	}

	const allTribesRaw = await db.tribe.findMany({
		where: membership ? { NOT: { id: membership.tribe.id } } : {},
		orderBy: { createdAt: 'desc' },
		select: { ...TRIBE_PUBLIC_SELECT, _count: { select: { members: true } } }
	});
	const allTribes = allTribesRaw.map(t => ({ ...t, memberCount: t._count.members }));

	// Only the owner edits the Discord webhook, so only the owner receives it.
	if (membership && membership.tribe.ownerUserId !== uid) {
		(membership.tribe as { discordWebhookUrl: string | null }).discordWebhookUrl = null;
	}

	return { membership, myId: uid, allTribes, activity, warRooms };
};
