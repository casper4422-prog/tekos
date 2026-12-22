// Discord signs every interaction with Ed25519. We must reject anything that doesn't verify —
// Discord also sends deliberately bad signatures when you save the endpoint URL to check this.
// https://discord.com/developers/docs/interactions/overview#setting-up-an-endpoint-validating-security-request-headers
import { createPublicKey, verify, type KeyObject } from 'node:crypto';

const SPKI_PREFIX = Buffer.from('302a300506032b6570032100', 'hex'); // DER header for a raw Ed25519 public key
let cached: { hex: string; key: KeyObject } | null = null;

function keyFor(hex: string): KeyObject | null {
	if (cached?.hex === hex) return cached.key;
	const raw = Buffer.from(hex, 'hex');
	if (raw.length !== 32) return null;
	const key = createPublicKey({ key: Buffer.concat([SPKI_PREFIX, raw]), format: 'der', type: 'spki' });
	cached = { hex, key };
	return key;
}

export function verifyDiscordRequest(publicKeyHex: string | undefined, signature: string | null, timestamp: string | null, body: string): boolean {
	if (!publicKeyHex || !signature || !timestamp || !/^[0-9a-f]{128}$/i.test(signature)) return false;
	// Reject stale requests (replays) — Discord's timestamps are seconds
	const ts = Number(timestamp);
	if (!Number.isFinite(ts) || Math.abs(Date.now() / 1000 - ts) > 300) return false;
	try {
		const key = keyFor(publicKeyHex.trim());
		if (!key) return false;
		return verify(null, Buffer.from(timestamp + body), key, Buffer.from(signature, 'hex'));
	} catch {
		return false;
	}
}
