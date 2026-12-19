import { decrypt } from '$lib/crypto';

/** Replace the stored RCON password with '<saved>' before settings leave the server. */
export function redactRconPassword(settings: Record<string, unknown>): Record<string, unknown> {
	const cluster = settings.cluster as Record<string, unknown> | null | undefined;
	if (!cluster) return settings;
	const rcon = cluster.rcon as Record<string, unknown> | null | undefined;
	if (!rcon?.password) return settings;
	let decrypted: string | undefined;
	try { decrypted = decrypt(rcon.password as string); } catch { /* not encrypted yet or key changed */ }
	const placeholder = decrypted !== undefined ? '<saved>' : null;
	return { ...settings, cluster: { ...cluster, rcon: { ...rcon, password: placeholder } } };
}
