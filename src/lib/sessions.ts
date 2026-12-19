/**
 * Session revocation on top of stateless JWT cookies.
 *  - Logout puts the token's jti on a deny-list (revoked_sessions) until it would have expired.
 *  - Password change sets user.sessionsValidAfter → every older token dies.
 *  - A deleted account's tokens die too (user lookup fails).
 * Results are cached per token for 60s, so it's ~1 DB query per active user per minute.
 * Render runs a single instance, so local revocations take effect instantly.
 */
import { db } from '$lib/db';

type Payload = { userId: number; jti?: string; iat?: number; exp?: number };
const CACHE_MS = 60 * 1000;
const cache = new Map<string, { ok: boolean; at: number; userId: number }>();

function cacheKey(p: Payload) {
	return p.jti ?? `legacy:${p.userId}:${p.iat ?? 0}`;
}

export async function isSessionValid(p: Payload): Promise<boolean> {
	const key = cacheKey(p);
	const hit = cache.get(key);
	if (hit && Date.now() - hit.at < CACHE_MS) return hit.ok;

	const [user, revoked] = await Promise.all([
		db.user.findUnique({ where: { id: p.userId }, select: { sessionsValidAfter: true } }),
		p.jti ? db.revokedSession.findUnique({ where: { jti: p.jti }, select: { jti: true } }) : Promise.resolve(null)
	]);
	let ok = !!user && !revoked;
	if (ok && user?.sessionsValidAfter && (p.iat ?? 0) * 1000 < user.sessionsValidAfter.getTime()) ok = false;

	if (cache.size > 20000) cache.clear(); // crude bound; entries are cheap to rebuild
	cache.set(key, { ok, at: Date.now(), userId: p.userId });
	return ok;
}

/** End one session (logout). */
export async function revokeSession(p: Payload): Promise<void> {
	cache.set(cacheKey(p), { ok: false, at: Date.now(), userId: p.userId });
	if (!p.jti) return; // pre-jti token: cookie is cleared; it expires within 7 days
	const expiresAt = new Date((p.exp ?? Math.floor(Date.now() / 1000) + 7 * 86400) * 1000);
	await db.revokedSession.upsert({ where: { jti: p.jti }, create: { jti: p.jti, expiresAt }, update: {} });
	// Opportunistic cleanup of rows past their token expiry.
	db.revokedSession.deleteMany({ where: { expiresAt: { lt: new Date() } } }).catch(() => {});
}

/** End every session for a user issued before now (password change). Issue a fresh token after. */
export async function revokeAllSessions(userId: number): Promise<void> {
	// Whole seconds, so a token signed in this same second (the replacement) stays valid.
	const cutoff = new Date(Math.floor(Date.now() / 1000) * 1000);
	await db.user.update({ where: { id: userId }, data: { sessionsValidAfter: cutoff } });
	for (const [k, v] of cache) if (v.userId === userId) cache.delete(k);
}
