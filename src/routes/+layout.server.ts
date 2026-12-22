import { redirect } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';
import { db } from '$lib/db';

const lastSeenCache = new Map<number, number>();


export const load: LayoutServerLoad = async ({ locals, url }) => {
	const isLanding = url.pathname === '/';
	const isPublic = isLanding || url.pathname.startsWith('/login') || url.pathname.startsWith('/api/auth');
	// Guest mode was removed 2026-12-22 (Casper) — everything but the landing + sign-in needs an account.
	if (!locals.user && !isPublic) redirect(302, '/login');

	const unreadCount = locals.user
		? await db.notification.count({ where: { userId: locals.user.id, read: false } }).catch(() => 0)
		: 0;

	if (locals.user) {
		const now = Date.now();
		const last = lastSeenCache.get(locals.user.id) ?? 0;
		if (now - last > 60_000) {
			lastSeenCache.set(locals.user.id, now);
			db.user.update({ where: { id: locals.user.id }, data: { lastSeen: new Date() } }).catch(() => {});
		}
	}

	return { user: locals.user, unreadCount };
};
