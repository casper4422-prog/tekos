import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import type { Prisma } from '@prisma/client';
import { db } from '$lib/db';
import { encrypt, isEncrypted } from '$lib/crypto';
import { redactRconPassword } from '$lib/settingsRedact';
import { isValidDiscordWebhookUrl } from '$lib/discordTribeWebhook';

function encryptRconPassword(settings: Record<string, unknown>): Record<string, unknown> {
	const cluster = settings.cluster as Record<string, unknown> | null | undefined;
	if (!cluster) return settings;
	const rcon = cluster.rcon as Record<string, unknown> | null | undefined;
	if (!rcon?.password || typeof rcon.password !== 'string' || rcon.password === '') return settings;
	if (isEncrypted(rcon.password)) return settings;
	return { ...settings, cluster: { ...cluster, rcon: { ...rcon, password: encrypt(rcon.password) } } };
}

const ALLOWED_KEYS = new Set([
	'mapPalette',
	'theme',
	'privacy',
	'notifications',
	'cluster',
	'servers',
	'integrations'
]);

export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user) return json({ error: 'Unauthorized' }, { status: 401 });
	const user = await db.user.findUnique({
		where: { id: locals.user.id },
		select: { settings: true, pinnedCreatures: true }
	});
	const settings = (user?.settings as Record<string, unknown> | null) ?? {};
	// Backfill legacy theme stored on pinnedCreatures JSON
	const legacy = (user?.pinnedCreatures as Record<string, unknown> | null) ?? {};
	const merged: Record<string, unknown> = { ...settings };
	if (merged.theme == null && !Array.isArray(legacy) && (legacy as any).theme) {
		merged.theme = (legacy as any).theme;
	}
	if (merged.mapPalette == null && !Array.isArray(legacy) && (legacy as any).mapPalette) {
		merged.mapPalette = (legacy as any).mapPalette;
	}
	return json(redactRconPassword(merged));
};

export const PUT: RequestHandler = async ({ request, locals }) => {
	if (!locals.user) return json({ error: 'Unauthorized' }, { status: 401 });
	const uid = locals.user.id;
	const body = (await request.json()) as Record<string, unknown>;

	const user = await db.user.findUnique({
		where: { id: uid },
		select: { settings: true }
	});
	const existing = ((user?.settings as Record<string, unknown> | null) ?? {}) as Record<string, unknown>;
	const next: Record<string, unknown> = { ...existing };

	for (const [key, value] of Object.entries(body)) {
		if (!ALLOWED_KEYS.has(key)) continue;
		if (key === 'integrations') {
			if (typeof value !== 'object' || value === null || Array.isArray(value)) continue;
			const hook = (value as Record<string, unknown>).discordWebhook;
			if (typeof hook === 'string' && hook.trim() && !isValidDiscordWebhookUrl(hook)) {
				return json({ error: 'That isn\'t a Discord webhook link. In Discord: channel settings → Integrations → Webhooks → Copy Webhook URL.' }, { status: 400 });
			}
			const ev = (value as Record<string, unknown>).discordEvents;
			if (ev !== undefined) {
				const ok = typeof ev === 'object' && ev !== null && !Array.isArray(ev)
					&& Object.entries(ev).every(([k, v]) => ['tribeAnnounce', 'warRoom', 'badge', 'trade', 'offerDm'].includes(k) && typeof v === 'boolean');
				if (!ok) return json({ error: 'Invalid Discord event settings' }, { status: 400 });
			}
		}
		if (key === 'theme') {
			if (typeof value !== 'object' || value === null || Array.isArray(value)) continue;
			const t = value as Record<string, unknown>;
			const HEX = /^#[0-9a-fA-F]{6}$/;
			const allowed = ['primary', 'accent', 'bg'];
			if (!allowed.every(k => typeof t[k] === 'string' && HEX.test(t[k] as string))) continue;
		}
		if (key === 'cluster') {
			// Preserve the stored encrypted RCON password if the incoming payload omits it.
			// The UI deliberately sends no password field when the user hasn't re-typed it.
			const existingCluster = (existing.cluster ?? {}) as Record<string, unknown>;
			const existingRcon = (existingCluster.rcon ?? {}) as Record<string, unknown>;
			const incomingCluster = { ...((value ?? {}) as Record<string, unknown>) };
			// Cap the server list and drop the per-load live overlay before it's stored.
			if (Array.isArray(incomingCluster.servers)) {
				incomingCluster.servers = (incomingCluster.servers as unknown[])
					.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object')
					.slice(0, 25)
					.map(({ live: _live, ...rest }) => rest);
			}
			const incomingRcon = (incomingCluster.rcon ?? {}) as Record<string, unknown>;
			// Merge, don't replace: saving RCON alone must not wipe the server list (and vice versa).
			const merged: Record<string, unknown> = { ...existingCluster, ...incomingCluster };
			if (incomingCluster.rcon !== undefined) {
				merged.rcon = { ...existingRcon, ...incomingRcon };
				if (!incomingRcon.password && existingRcon.password) (merged.rcon as Record<string, unknown>).password = existingRcon.password;
			}
			next[key] = merged;
			continue;
		}
		next[key] = value;
	}

	const toSave = encryptRconPassword(next);
	await db.user.update({ where: { id: uid }, data: { settings: toSave as Prisma.InputJsonValue } });
	return json({ ok: true, settings: redactRconPassword(next) });
};
