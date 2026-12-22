// Lineage mutation counter (Ancestry screen: Matrilineal / Patrilineal).
// Separate from per-stat mutation levels. Stored on creature.data as
// mutationsMaternal / mutationsPaternal, or mutationsTotal when only the sum is known
// (ASB's spreadsheet "MutationCount" column).

const num = (v: string): number | undefined => {
	const t = v.replace(/[,\s]/g, '');
	if (!t) return undefined;
	const n = Math.trunc(Number(t));
	return Number.isFinite(n) && n >= 0 ? Math.min(n, 1e15) : undefined;
};

/** Form strings → fields to save. Blank both = clears the counter. */
export function counterFields(maternal: string, paternal: string) {
	const m = num(maternal), p = num(paternal);
	const any = m !== undefined || p !== undefined;
	return {
		mutationsMaternal: any ? (m ?? 0) : undefined,
		mutationsPaternal: any ? (p ?? 0) : undefined,
		// a hand-entered counter replaces an imported total-only value
		...(any ? { mutationsTotal: undefined } : {})
	};
}

export type CounterView = { maternal?: number; paternal?: number; total: number } | null;

export function readCounter(d: { mutationsMaternal?: unknown; mutationsPaternal?: unknown; mutationsTotal?: unknown } | null | undefined): CounterView {
	if (!d) return null;
	const m = typeof d.mutationsMaternal === 'number' ? d.mutationsMaternal : undefined;
	const p = typeof d.mutationsPaternal === 'number' ? d.mutationsPaternal : undefined;
	if (m !== undefined || p !== undefined) return { maternal: m ?? 0, paternal: p ?? 0, total: (m ?? 0) + (p ?? 0) };
	if (typeof d.mutationsTotal === 'number') return { total: d.mutationsTotal };
	return null;
}
