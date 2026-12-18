import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db } from '$lib/db';
import { requireUser } from '$lib/auth';

export const GET: RequestHandler = async ({ locals }) => {
	const uid = requireUser(locals).id;

	// Get friend IDs
	const friendships = await db.friendship.findMany({
		where: { OR: [{ userId:uid, status:'accepted' }, { friendUserId:uid, status:'accepted' }] }
	});
	const friendIds = friendships.map(f => f.userId === uid ? f.friendUserId : f.userId);
	const networkIds = [...new Set([uid, ...friendIds])];

	const events = await db.activityEvent.findMany({
		where: { userId: { in: networkIds } },
		orderBy: { createdAt: 'desc' },
		take: 60,
		include: { user: { select: { id:true, nickname:true } } }
	});

	return json(events);
};

// No POST: feed events are only written server-side (creature add, trade list, boss fight)
// so nobody can post fake badges or boss kills into friends' feeds.
