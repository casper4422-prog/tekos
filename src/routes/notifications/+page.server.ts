import type { PageServerLoad } from './$types';
import { db } from '$lib/db';

export const load: PageServerLoad = async ({ locals }) => {
	const uid = locals.user!.id;

	const notifs = await db.notification.findMany({
		where: { userId: uid },
		orderBy: { createdAt: 'desc' },
		take: 50
	});

	// Live state for actionable notifications, so Accept/Decline only shows
	// while the request can still be answered (it may have been handled from
	// the Network or Tribe page, or a legacy payload may lack IDs).
	const actionable = notifs.filter(n => ['friend_request', 'tribe_join_request', 'tribe_invite'].includes(n.type));
	const actorIds = [...new Set(actionable.map(n => n.actorUserId).filter((x): x is number => x != null))];
	const [pendingFriends, adminOf, myMembership] = await Promise.all([
		db.friendship.findMany({ where: { friendUserId: uid, status: 'pending', userId: { in: actorIds } }, select: { id: true, userId: true } }),
		db.tribeMembership.findMany({ where: { userId: uid, role: { in: ['owner', 'admin'] } }, select: { tribeId: true } }),
		db.tribeMembership.findFirst({ where: { userId: uid }, select: { tribeId: true } })
	]);
	const pendingJoins = adminOf.length
		? await db.tribeJoinRequest.findMany({ where: { tribeId: { in: adminOf.map(a => a.tribeId) }, status: 'pending', userId: { in: actorIds } }, select: { id: true, userId: true } })
		: [];
	const stateFor = (n: (typeof notifs)[number]): string | null => {
		if (!actionable.includes(n)) return null;
		const p = (n.payload ?? {}) as Record<string, unknown>;
		if (typeof p.resolved === 'string') return p.resolved;
		if (n.type === 'friend_request') {
			const fid = Number(p.friendshipId ?? p.requestId ?? 0);
			return pendingFriends.some(f => (fid ? f.id === fid : f.userId === n.actorUserId)) ? 'pending' : 'handled';
		}
		if (n.type === 'tribe_join_request') {
			const rid = Number(p.requestId ?? p.joinRequestId ?? 0);
			return pendingJoins.some(j => (rid ? j.id === rid : j.userId === n.actorUserId)) ? 'pending' : 'handled';
		}
		// tribe_invite: answerable while you're not in a tribe yet.
		if (myMembership) return myMembership.tribeId === Number(p.tribeId) ? 'accepted' : 'handled';
		return 'pending';
	};
	const notifsWithState = notifs.map(n => ({ ...n, actionState: stateFor(n) }));

	// Find the nearest upcoming War Room across all tribes the user belongs to.
	// Used by the boss countdown chip on relevant notifications. If none exists,
	// the chip is hidden.
	const memberships = await db.tribeMembership.findMany({
		where: { userId: uid },
		select: { tribeId: true }
	});
	const tribeIds = memberships.map(m => m.tribeId);

	let nextWarRoom: { id: number; bossName: string; scheduledAt: string; tribeId: number; tribeName: string | null } | null = null;
	if (tribeIds.length > 0) {
		const room = await db.warRoom.findFirst({
			where: {
				tribeId: { in: tribeIds },
				status: { in: ['scheduled', 'in_progress'] },
				scheduledAt: { gte: new Date() }
			},
			orderBy: { scheduledAt: 'asc' },
			include: { tribe: { select: { name: true } } }
		});
		if (room) {
			nextWarRoom = {
				id: room.id,
				bossName: room.bossName,
				scheduledAt: room.scheduledAt.toISOString(),
				tribeId: room.tribeId,
				tribeName: room.tribe?.name ?? null
			};
		}
	}

	// Overseer rooms I'm in count too — take whichever starts first.
	const mine = await db.arenaSession.findFirst({
		where: { status: 'open', scheduledAt: { gte: new Date() }, members: { some: { userId: uid } } },
		orderBy: { scheduledAt: 'asc' },
		select: { id: true, bossName: true, scheduledAt: true }
	});
	if (mine?.scheduledAt && (!nextWarRoom || mine.scheduledAt.toISOString() < nextWarRoom.scheduledAt)) {
		nextWarRoom = { id: mine.id, bossName: mine.bossName, scheduledAt: mine.scheduledAt.toISOString(), tribeId: 0, tribeName: null };
	}

	return { notifs: notifsWithState, nextWarRoom };
};
