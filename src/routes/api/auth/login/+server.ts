import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db } from '$lib/db';
import { signToken, sessionCookie } from '$lib/auth';
import { rateLimit } from '$lib/rateLimit';
import bcrypt from 'bcryptjs';

export const POST: RequestHandler = async ({ request, cookies, getClientAddress }) => {
	if (rateLimit(`login:${getClientAddress()}`, 10, 15 * 60 * 1000)) return json({ error: 'Too many attempts, try again in 15 minutes' }, { status: 429 });
	const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
	const identifier = typeof body.identifier === 'string' ? body.identifier.trim() : '';
	const password = typeof body.password === 'string' ? body.password : '';
	if (!identifier || !password || identifier.length > 254 || password.length > 200) return json({ error: 'Missing fields' }, { status: 400 });

	const user = await db.user.findFirst({
		where: { OR: [{ email: { equals: identifier, mode: 'insensitive' } }, { nickname: identifier }] }
	});
	if (!user || !user.passwordHash) return json({ error: 'Invalid credentials' }, { status: 401 });

	const ok = await bcrypt.compare(password, user.passwordHash);
	if (!ok) return json({ error: 'Invalid credentials' }, { status: 401 });

	await db.user.update({ where: { id: user.id }, data: { lastSeen: new Date() } });

	const token = await signToken({ userId: user.id, email: user.email });
	cookies.set('tek_session', token, { path: '/', httpOnly: true, sameSite: 'lax', maxAge: 60 * 60 * 24 * 7, secure: process.env.NODE_ENV === 'production' });

	return json({ ok: true, user: { id: user.id, email: user.email, nickname: user.nickname } });
};
