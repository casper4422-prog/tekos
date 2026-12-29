/** Casper's Discord blocks links in channels (2026-12-29), so anything TekOS posts there loses them — even in text a player typed. */
export function stripLinks(s: string): string {
	return s
		.replace(/\[([^\]]+)\]\(\s*<?https?:\/\/[^)]*\)/gi, '$1')
		.replace(/<?(?:https?:\/\/|www\.)[^\s<>]+>?|(?:discord\.gg|discord(?:app)?\.com\/invite)\/[^\s<>]+/gi, '[link removed]');
}

/** Same, for every piece of text in a Discord embed. Drops link targets such as `url`. */
export function stripLinksDeep<T>(v: T): T {
	if (typeof v === 'string') return stripLinks(v) as T;
	if (Array.isArray(v)) return v.map(stripLinksDeep) as T;
	if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).filter(([k]) => k !== 'url').map(([k, x]) => [k, stripLinksDeep(x)])) as T;
	return v;
}
