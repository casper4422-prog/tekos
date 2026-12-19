import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db } from '$lib/db';
import { syncDiscordRoles } from '$lib/discordRoles';
import bcrypt from 'bcryptjs';
import { signToken, COOKIE_NAME } from '$lib/auth';
import { revokeAllSessions } from '$lib/sessions';

export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user) return json({ error: 'Unauthorized' }, { status: 401 });
	const user = await db.user.findUnique({
		where: { id: locals.user.id },
		select: { id: true, email: true, nickname: true, discordName: true, bio: true, bannerImage: true, lookingFor: true, pinnedCreatures: true, lastSeen: true, createdAt: true }
	});
	return json(user);
};

export const PUT: RequestHandler = async ({ request, locals, cookies }) => {
	if (!locals.user) return json({ error: 'Unauthorized' }, { status: 401 });
	const { nickname, bio, lookingFor, bannerImage, avatarImage, currentPassword, newPassword } = await request.json();
	const optStr = (v: unknown) => v === undefined || v === null || typeof v === 'string';
	if (![nickname, bio, lookingFor, bannerImage, avatarImage].every(optStr)) return json({ error: 'Invalid field type' }, { status: 400 });
	// '@' is not allowed so a callsign can never collide with someone's email at login.
	if (nickname && !/^[\p{L}\p{N} _.\-]{2,32}$/u.test(nickname.trim())) return json({ error: 'Callsign must be 2–32 letters, numbers, spaces, _ . or -' }, { status: 400 });
	if ((bio?.length ?? 0) > 2000 || (lookingFor?.length ?? 0) > 500) return json({ error: 'Bio max 2000, Looking For max 500 characters' }, { status: 400 });
	for (const img of [bannerImage, avatarImage]) {
		if (!img) continue;
		let ok = img.length <= 2048;
		try { ok = ok && new URL(img).protocol === 'https:'; } catch { ok = false; }
		if (!ok) return json({ error: 'Images must be https:// links' }, { status: 400 });
	}
	if (nickname) {
		const taken = await db.user.findFirst({ where: { nickname: nickname.trim(), NOT: { id: locals.user.id } }, select: { id: true } });
		if (taken) return json({ error: 'That callsign is taken' }, { status: 409 });
	}

	if (newPassword) {
		if (typeof newPassword !== 'string' || newPassword.length < 8 || newPassword.length > 200) return json({ error: 'Password must be 8–200 characters' }, { status: 400 });
		const user = await db.user.findUnique({ where: { id: locals.user.id } });
		if (!user?.passwordHash) return json({ error: 'No password set' }, { status: 400 });
		const ok = await bcrypt.compare(currentPassword ?? '', user.passwordHash);
		if (!ok) return json({ error: 'Current password is incorrect' }, { status: 403 });
		const passwordHash = await bcrypt.hash(newPassword, 12);
		await db.user.update({ where: { id: locals.user.id }, data: { passwordHash } });
		// New password → sign out every other device, keep this one signed in with a fresh token.
		await revokeAllSessions(locals.user.id);
		const token = await signToken({ userId: user.id, email: user.email });
		cookies.set(COOKIE_NAME, token, { path: '/', httpOnly: true, sameSite: 'lax', maxAge: 60 * 60 * 24 * 7, secure: process.env.NODE_ENV === 'production' });
	}

	const updated = await db.user.update({
		where: { id: locals.user.id },
		data: {
			nickname: nickname ? nickname.trim() : undefined,
			bio: bio ?? undefined,
			lookingFor: lookingFor ?? undefined,
			bannerImage: bannerImage ?? undefined,
			avatarImage: avatarImage ?? undefined
		},
		select: { id: true, email: true, nickname: true, bio: true, lookingFor: true, bannerImage: true, avatarImage: true }
	});
	return json(updated);
};

export const DELETE: RequestHandler = async ({ request, locals }) => {
	if (!locals.user) return json({ error: 'Unauthorized' }, { status: 401 });
	const { password } = await request.json().catch(() => ({}));
	if (!password) return json({ error: 'Password required to delete account' }, { status: 400 });
	const user = await db.user.findUnique({ where: { id: locals.user.id } });
	// Discord-only users (no password) must confirm by sending their nickname as confirmation
	if (!user?.passwordHash) {
		if (password !== user?.nickname) return json({ error: 'Enter your survivor name to confirm deletion' }, { status: 403 });
	} else {
		const ok = await bcrypt.compare(password, user.passwordHash);
		if (!ok) return json({ error: 'Incorrect password' }, { status: 403 });
	}
	await syncDiscordRoles(locals.user.id, { strip: true }).catch(() => {});
	await db.user.delete({ where: { id: locals.user.id } });
	return json({ ok: true });
};
