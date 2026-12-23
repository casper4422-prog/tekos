/**
 * Turns ARK game-log lines (RCON `GetGameLog`) into feed events.
 * Pure — tested by scripts/rcon-test.mjs.
 */
export type ServerEventKind = 'boss' | 'announcement' | 'join' | 'leave' | 'tame' | 'kill' | 'chat';
export type ParsedEvent = { kind: ServerEventKind; text: string; at: Date | null };

/** Only these may ever be shown to anyone but the admin who connected the server. */
export const PUBLIC_KINDS: ReadonlySet<ServerEventKind> = new Set(['boss', 'announcement']);

const BOSSES = [
	'Broodmother', 'Megapithecus', 'Overseer', 'Manticore', 'Rockwell', 'King Titan', 'Desert Titan', 'Forest Titan', 'Ice Titan',
	'Crystal Wyvern Queen', 'Dinopithecus King', 'Moeder', 'Master Controller', 'Natrix', 'Thodes', 'Hydraskos', 'Lost King', 'Lost Queen',
	'Fenrisulfr', 'Beyla', 'Steinbj', 'Iceworm Queen', 'Lava Elemental', 'Colossus', 'Kroaratos', 'Drathorak', 'Abyssalus', 'Shallocis', 'Dodo ?Rex', 'Dodo ?Wyvern'
].join('|');
// The boss must come first ("Broodmother was defeated") or be the thing beaten ("defeated the Broodmother").
// "Bob was killed by Broodmother" is a player death, not a boss kill.
const BOSS_SUBJECT = new RegExp(`\\b(?:${BOSSES})\\w*\\b.*\\b(?:summoned|spawned|defeated|killed|slain)\\b(?!.*\\b(?:has|have) been \\w+ by a wild)`, 'i');
const BOSS_OBJECT = new RegExp(`\\b(?:summoned|defeated|killed|slew)\\b(?! by)[^!]*\\b(?:${BOSSES})`, 'i');
const DEATH_BY = new RegExp(`(?:was )?killed by .*(?:${BOSSES})`, 'i');

const TIME = /(\d{4})\.(\d{2})\.(\d{2})[_-](\d{2})\.(\d{2})\.(\d{2})/;

function stamp(line: string): Date | null {
	const m = line.match(TIME);
	if (!m) return null;
	const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]));
	return Number.isNaN(d.getTime()) ? null : d;
}

export function cleanLine(raw: string): string {
	return raw
		.replace(/<RichColor[^>]*>/gi, '').replace(/<\/?>/g, '')
		.replace(/^(?:\[[^\]]*\])+/, '')                                  // [2026.01.01-10.00.00:123][ 45]
		.replace(/^\s*\d{4}\.\d{2}\.\d{2}[_-]\d{2}\.\d{2}\.\d{2}:?\s*/, '')
		.replace(/^Tribe [^:]*, ID \d+:\s*/i, '')
		.replace(/^Day \d+, \d+:\d+:\d+:\s*/i, '')
		.replace(/\s*[\[(](?:PlayerName|UniqueNetId|SteamID|ARKID|Platform)[:\s][^\])]*[\])]/gi, '')
		.replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim()
		.slice(0, 300);
}

export function parseLine(raw: string): ParsedEvent | null {
	if (!raw.trim() || /Server received, But no response/i.test(raw)) return null;
	const at = stamp(raw);
	const text = cleanLine(raw);
	if (!text) return null;
	const say = text.match(/^AdminCmd:\s*(?:cheat\s+|admincheat\s+)?(?:Broadcast|ServerChat)\s+(.+)$/i) ?? text.match(/^SERVER:\s*(.+)$/);
	if (say) return { kind: 'announcement', text: say[1].trim(), at };
	if (/^AdminCmd:/i.test(text)) return null; // other admin commands stay private, always
	if (/ joined this ARK!?/i.test(text)) return { kind: 'join', text: text.replace(/!?$/, ''), at };
	if (/ left this ARK!?/i.test(text)) return { kind: 'leave', text: text.replace(/!?$/, ''), at };
	// A chat line quotes whatever a player typed, so it is recognised before the wording checks below.
	if (/^[^:]{1,60} \([^)]{1,60}\):\s/.test(text)) return { kind: 'chat', text, at };
	if (/ tamed an? /i.test(text)) return { kind: 'tame', text, at };
	if (!DEATH_BY.test(text) && (BOSS_SUBJECT.test(text) || BOSS_OBJECT.test(text))) return { kind: 'boss', text, at };
	if (/ (?:was killed|killed|starved to death)/i.test(text)) return { kind: 'kill', text, at };
	return null;
}

export const parseGameLog = (out: string): ParsedEvent[] => out.split(/\r?\n/).map(parseLine).filter((e): e is ParsedEvent => !!e);
