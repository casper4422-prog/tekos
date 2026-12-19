import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireUser } from '$lib/auth';
import { rateLimit } from '$lib/rateLimit';
import { syncDiscordRoles } from '$lib/discordRoles';

export const POST: RequestHandler = async ({ locals }) => {
	const uid = requireUser(locals).id;
	if (rateLimit(`role-sync:${uid}`, 6, 60 * 60 * 1000)) return json({ error: 'Synced a lot already — try again in a bit.' }, { status: 429 });
	const result = await syncDiscordRoles(uid);
	if (!result.ok) return json({ error: result.message, reason: result.reason }, { status: result.reason === 'discord_error' ? 502 : 400 });
	return json(result);
};
