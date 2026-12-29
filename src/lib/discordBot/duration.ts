// "3h 20m", "45 min", "1 day 2 hours", "90" (minutes) → milliseconds. Null when it can't be read.
const UNIT: Record<string, number> = { m: 60_000, h: 3_600_000, d: 86_400_000 };

export function parseDuration(raw: string): number | null {
	const s = raw.trim().toLowerCase().replace(/^in\s+/, '');
	if (/^\d+$/.test(s)) return Number(s) * UNIT.m;
	const part = /(\d+(?:\.\d+)?)\s*(d(?:ays?)?|h(?:ours?|rs?)?|m(?:in(?:ute)?s?)?)(?![a-z])/g;
	if (s.replace(part, '').replace(/[\s,]|\band\b/g, '')) return null; // leftovers = not understood
	let ms = 0, any = false;
	for (const m of s.matchAll(part)) { ms += Number(m[1]) * UNIT[m[2][0]]; any = true; }
	return any ? Math.round(ms) : null;
}
