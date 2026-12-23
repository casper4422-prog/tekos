import { json, type RequestHandler } from '@sveltejs/kit';
import { verifyDiscordRequest } from '$lib/discordBot/verify';
import { discordPublicKey } from '$lib/discordBot/api';
import { handleInteraction } from '$lib/discordBot/commands';

// Discord's "Interactions Endpoint URL" — slash commands, buttons and modals arrive here.
// Set it in the Discord Developer Portal → General Information to
//   https://tekos.onrender.com/api/discord/interactions
// The matching public key is in $lib/discordBot/api.ts. Every request is signature-checked.
export const POST: RequestHandler = async ({ request }) => {
	const body = await request.text();
	if (body.length > 100_000) return new Response('Too large', { status: 413 });
	const ok = verifyDiscordRequest(discordPublicKey(), request.headers.get('x-signature-ed25519'), request.headers.get('x-signature-timestamp'), body);
	if (!ok) return new Response('Bad signature', { status: 401 });
	let interaction: unknown;
	try { interaction = JSON.parse(body); } catch { return new Response('Bad JSON', { status: 400 }); }
	try {
		return json(await handleInteraction(interaction as Parameters<typeof handleInteraction>[0]));
	} catch (e) {
		console.error('[discord-bot] interaction failed:', (e as Error).message);
		return json({ type: 4, data: { content: 'Something went wrong on the TekOS side. Try again in a moment.', flags: 64 } });
	}
};
