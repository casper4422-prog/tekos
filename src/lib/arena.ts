// Shared helpers for Overseer war rooms (ArenaSession).
/** Optional room start time: null when absent, a Date when valid, 'invalid' otherwise.
 *  Allows a 5-minute grace into the past for clock skew; caps at 30 days out. */
export function parseStart(raw: unknown): Date | null | 'invalid' {
	if (raw == null || raw === '') return null;
	const d = new Date(String(raw));
	if (Number.isNaN(d.getTime())) return 'invalid';
	const now = Date.now();
	if (d.getTime() < now - 5 * 60_000 || d.getTime() > now + 30 * 86_400_000) return 'invalid';
	return d;
}
