import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { verifyToken, COOKIE_NAME } from '$lib/auth';
import { revokeSession } from '$lib/sessions';

// POST only: a GET logout could be triggered by any other site with an <img> tag.
// SvelteKit's built-in origin check blocks cross-site form POSTs.
export const POST: RequestHandler = async ({ cookies }) => {
	const token = cookies.get(COOKIE_NAME);
	if (token) {
		const payload = await verifyToken(token);
		if (payload) await revokeSession(payload).catch(() => {});
	}
	cookies.delete(COOKIE_NAME, { path: '/' });
	redirect(303, '/login');
};
