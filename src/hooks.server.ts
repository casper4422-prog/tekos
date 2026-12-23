import type { Handle, ServerInit } from '@sveltejs/kit';
import { registerCommands } from '$lib/discordBot/commands';
import { verifyToken, COOKIE_NAME } from '$lib/auth';
import { isSessionValid } from '$lib/sessions';
import { startBackgroundJobs } from '$lib/background';

// Once per server start: the bot's slash commands (no-op without the env vars) and the minute-by-minute jobs.
export const init: ServerInit = async () => {
	registerCommands().catch(e => console.warn('[discord-bot] register failed:', (e as Error).message));
	startBackgroundJobs();
};

export const handle: Handle = async ({ event, resolve }) => {
	event.locals.user = null;
	const token = event.cookies.get(COOKIE_NAME);
	if (token) {
		const payload = await verifyToken(token);
		const valid = payload ? await isSessionValid(payload).catch(() => false) : false;
		if (payload && valid) {
			event.locals.user = { id: payload.userId, email: payload.email, nickname: null };
			// Lazily load nickname — pages that need it will fetch from DB directly
		} else {
			// Expired, revoked, or the account is gone — drop the dead cookie.
			event.cookies.delete(COOKIE_NAME, { path: '/' });
		}
	}

	const response = await resolve(event);
	response.headers.set('X-Frame-Options', 'DENY');
	response.headers.set('X-Content-Type-Options', 'nosniff');
	response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
	response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
	response.headers.set('Content-Security-Policy',
		"default-src 'self'; " +
		"img-src 'self' data: blob: https:; " +
		"font-src 'self' https://fonts.gstatic.com; " +
		"style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
		// 'wasm-unsafe-eval' lets the photo stat reader (src/lib/ocr/engine.ts) run its WASM core.
		"script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; " +
		"worker-src 'self' blob:; " +
		// cdn.jsdelivr.net: the stat reader's model files (data only — see src/lib/ocr/engine.ts)
		"connect-src 'self' blob: https://discord.com https://cdn.jsdelivr.net;"
	);
	return response;
};
