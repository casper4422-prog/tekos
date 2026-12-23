/**
 * Reads the game log of every server an admin has connected (Settings → Cluster → RCON),
 * once a minute, and stores the lines as Server Feed events.
 *
 * Only `GetGameLog` is ever sent. Boss and announcement lines are shared with everyone who
 * follows that server, but only when the RCON address matches the address Wildcard's server
 * list gives for it — otherwise anyone could post fake news for somebody else's server.
 */
import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { db } from '$lib/db';
import { decrypt } from '$lib/crypto';
import { notify } from '$lib/notify';
import { serverByName } from '$lib/arkServers';
import { rconCommand, resolvePublic, RconError } from './client';
import { parseGameLog, PUBLIC_KINDS, type ParsedEvent } from './parse';

type RconConfig = { host: string; port: number; password: string; server: string };
export type RconStatus = { ok: boolean; message: string; at: string; shared: boolean };

type State = { config: string; status: RconStatus; failures: number; nextTry: number };
const states = new Map<number, State>();
const FRESH_MS = 15 * 60_000;
const NEWS_WINDOW_MS = 10 * 60_000;
const NEWS_MAX = 5;
const newsSent = new Map<string, number[]>();

export function readConfig(settings: unknown): RconConfig | null {
	const r = (settings as { cluster?: { rcon?: Record<string, unknown> } } | null)?.cluster?.rcon;
	if (!r?.host || !r.password) return null;
	const port = Number(r.port);
	if (!Number.isInteger(port) || port < 1024 || port > 65535) return null;
	try { return { host: String(r.host).trim(), port, password: decrypt(String(r.password)), server: String(r.server ?? '').trim() }; }
	catch { return null; }
}

const fingerprint = (c: RconConfig) => createHash('sha256').update(JSON.stringify(c)).digest('hex');

export function rconStatus(userId: number): RconStatus | null {
	return states.get(userId)?.status ?? null;
}

async function store(userId: number, name: string, shared: boolean, events: ParsedEvent[]) {
	const now = Date.now();
	const serverKey = name.toLowerCase();
	const seen = new Map<string, number>();
	const rows = events.map(e => {
		// The same words twice in one second are two events; the same line read twice is one.
		const base = `${serverKey}|${e.at?.getTime() ?? new Date(now).toISOString().slice(0, 16)}|${e.text}`;
		const n = seen.get(base) ?? 0;
		seen.set(base, n + 1);
		const at = e.at && e.at.getTime() <= now + 5 * 60_000 ? e.at : new Date(now);
		return {
			ownerUserId: userId, serverKey, serverName: name, kind: e.kind, text: e.text,
			shared: shared && PUBLIC_KINDS.has(e.kind), hash: createHash('sha1').update(`${base}|${n}`).digest('hex'), occurredAt: at
		};
	}).filter(r => now - r.occurredAt.getTime() < 7 * 86_400_000);
	if (!rows.length) return;
	const known = new Set((await db.serverEvent.findMany({ where: { ownerUserId: userId, hash: { in: rows.map(r => r.hash) } }, select: { hash: true } })).map(r => r.hash));
	const fresh = rows.filter(r => !known.has(r.hash));
	if (!fresh.length) return;
	await db.serverEvent.createMany({ data: fresh, skipDuplicates: true });
	for (const r of fresh) {
		if (!r.shared || now - r.occurredAt.getTime() >= FRESH_MS) continue;
		// Two admins can connect the same server; followers should hear about it once.
		const other = await db.serverEvent.findFirst({ where: { serverKey, shared: true, text: r.text, occurredAt: r.occurredAt, ownerUserId: { not: userId } }, select: { id: true } });
		if (!other) await tellFollowers(r.serverName, r.kind, r.text);
	}
}

/** In-app notification for everyone who added this server. At most 5 per server every 10 minutes. */
async function tellFollowers(name: string, kind: string, text: string) {
	const key = name.toLowerCase(), now = Date.now();
	const recent = (newsSent.get(key) ?? []).filter(t => now - t < NEWS_WINDOW_MS);
	if (recent.length >= NEWS_MAX) return;
	newsSent.set(key, [...recent, now]);
	const followers = await db.user.findMany({
		where: { settings: { path: ['cluster', 'servers'], array_contains: [{ name }] as Prisma.InputJsonValue } },
		select: { id: true }, take: 5000
	});
	for (let i = 0; i < followers.length; i += 20) {
		await Promise.all(followers.slice(i, i + 20).map(f => notify(f.id, null, kind === 'boss' ? 'server_boss' : 'server_announcement', { serverName: name, text: text.slice(0, 200) })));
	}
}

/** Read one server now. Never throws; the result is also what Settings shows. */
export async function pollServer(userId: number, c: RconConfig): Promise<RconStatus> {
	const config = fingerprint(c);
	const prev = states.get(userId);
	let status: RconStatus, failures = 0, wait = 0;
	const at = new Date().toISOString();
	try {
		const ip = await resolvePublic(c.host);
		const out = await rconCommand(ip, c.port, c.password, 'GetGameLog');
		const listed = c.server ? await serverByName(c.server).catch(() => null) : null;
		const shared = !!listed && listed.ip === ip;
		await store(userId, c.server || c.host, shared, parseGameLog(out));
		status = { ok: true, shared, at, message: 'Connected. Reading the game log every minute.' };
	} catch (e) {
		const known = e instanceof RconError;
		if (!known) console.error('[rcon] poll failed:', (e as Error).message);
		failures = (prev?.config === config ? prev.failures : 0) + 1;
		// A wrong password is retried once an hour, so TekOS never looks like someone guessing.
		wait = known && e.code === 'auth' ? 60 * 60_000 : Math.min(30, 2 ** failures) * 60_000;
		status = { ok: false, shared: false, at, message: known ? e.message : 'Something went wrong on the TekOS side.' };
	}
	states.set(userId, { config, status, failures, nextTry: Date.now() + wait });
	return status;
}

let running = false;
export async function pollAllServers(): Promise<void> {
	if (running) return;
	running = true;
	try {
		const users = await db.user.findMany({
			where: { settings: { path: ['cluster', 'rcon', 'host'], string_contains: '.' } },
			select: { id: true, settings: true }
		});
		const jobs = users.flatMap(u => {
			const c = readConfig(u.settings);
			if (!c) return [];
			const s = states.get(u.id);
			return s && s.config === fingerprint(c) && Date.now() < s.nextTry ? [] : [{ id: u.id, c }];
		});
		const active = new Set(users.map(u => u.id));
		for (const id of states.keys()) if (!active.has(id)) states.delete(id);
		for (let i = 0; i < jobs.length; i += 5) await Promise.all(jobs.slice(i, i + 5).map(j => pollServer(j.id, j.c)));
	} finally { running = false; }
}

export async function pruneServerEvents(): Promise<void> {
	await db.serverEvent.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 7 * 86_400_000) } } });
}
