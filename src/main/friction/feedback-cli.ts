import { FRICTION_KINDS, FRICTION_LEVELS, isFrictionKind, isFrictionLevel, type FrictionLevel } from '../../shared/friction/friction-entry';
import { FEEDBACK_LIST_LIMIT, sinceTime, type FrictionFilter } from '../../shared/friction/friction-list';
import { readFlagWords } from '../command/flags';

// The `feedback` command's words (docs/friction): an agent saying what got in its way, and the log read
// back for a research card. The feedback_ tools of the dashboard MCP server run it.

// The first word on the line of an agent in the sandbox, which cannot write the log itself: [FEEDBACK_REQUEST,
// level, text].
export const FEEDBACK_REQUEST = 'feedback-request';

export const FEEDBACK_USAGE = `feedback — what got in an agent's way, kept in the app's friction log beside the app's own refusals

  feedback [--level info|warn|error] <text>
      info (the default) a suggestion or a wish, warn something confusing or a refusal you believe was
      wrong and worked around, error something broken that stopped the work. The pane, project, card
      and session are attached for you.
  feedback list [--new] [--since <date>] [--level <level>] [--kind <kind>] [--project <name>] [--limit <n>]
      the newest ${FEEDBACK_LIST_LIMIT} entries kept (--limit for more), each with its id and whether it is
      new, linked to a card or handled, with counts over every one the filters match; --new keeps only
      those nobody has looked at, --since narrows it to a date (local) or time on.
      Kinds: ${FRICTION_KINDS.join(', ')}.
  feedback link <entry>... <card id> [--project <name>]
      links each entry, and every entry of the same kind and call, to a card on the board of the
      folder you are in or of --project; once the card is finished, the entries count as handled.
  feedback handled <entry>...
      ticks each entry, and every entry of the same kind and call, as handled.
      Either changes nothing when one of the ids is not in the log.`;

// Said in every session's system prompt (dispatch.ts): agents rarely complain on their own, so they are
// told when it is wanted and when it is not.
export const FEEDBACK_PROMPT = 'When a dashboard command confused you, refused something you believe was right, or lacked'
  + ' something you needed, say so with `node "$DASHBOARD_COMMAND" feedback [--level info|warn|error] "<text>"` (or'
  + ' the feedback tool); never for progress notes.';

export type FeedbackCommand =
  | { verb: 'send'; level: FrictionLevel; text: string }
  | { verb: 'list'; filter: FrictionFilter; limit: number; onlyNew: boolean }
  | { verb: 'link'; entries: string[]; card: string; project: string | null }
  | { verb: 'handled'; entries: string[] };

type Parsed = { ok: true; command: FeedbackCommand } | { ok: false; message: string };

const refuse = (message: string): Parsed => ({ ok: false, message });

function readList(words: readonly string[]): Parsed {
  const read = readFlagWords(words, ['since', 'level', 'kind', 'project', 'limit'], ['new']);
  if ('message' in read) return refuse(read.message);
  if (read.positional.length > 0) return refuse(`feedback list takes only flags: ${read.positional.join(' ')}`);
  const flags = new Map(read.flags);
  const level = flags.get('level') ?? null;
  const kind = flags.get('kind') ?? null;
  const since = flags.get('since') ?? null;
  if (level !== null && !isFrictionLevel(level)) return refuse(`--level is one of ${FRICTION_LEVELS.join(', ')}`);
  if (kind !== null && !isFrictionKind(kind)) return refuse(`--kind is one of ${FRICTION_KINDS.join(', ')}`);
  if (since !== null && Number.isNaN(sinceTime(since))) return refuse(`--since takes a date or time, such as 2026-12-01: ${since}`);
  const limit = Number(flags.get('limit') ?? FEEDBACK_LIST_LIMIT);
  if (!Number.isInteger(limit) || limit < 1) return refuse(`--limit takes a count, such as 100: ${flags.get('limit')}`);
  const filter = { level, kind, project: flags.get('project') ?? null, since };
  return { ok: true, command: { verb: 'list', filter, limit, onlyNew: flags.has('new') } };
}

function readLink(words: readonly string[]): Parsed {
  const read = readFlagWords(words, ['project']);
  if ('message' in read) return refuse(read.message);
  const entries = read.positional.slice(0, -1);
  const card = read.positional.at(-1);
  if (card === undefined || entries.length === 0) return refuse('feedback link takes entry ids and a card id: feedback link <entry>... <card id>');
  return { ok: true, command: { verb: 'link', entries, card, project: new Map(read.flags).get('project') ?? null } };
}

function readHandled(words: readonly string[]): Parsed {
  const read = readFlagWords(words, []);
  if ('message' in read) return refuse(read.message);
  if (read.positional.length === 0) return refuse('feedback handled takes entry ids: feedback handled <entry>...');
  return { ok: true, command: { verb: 'handled', entries: read.positional } };
}

// `list`, `link` or `handled` first is that verb; anything else is feedback, its words the text and
// `--level` anywhere among them.
export function parseFeedbackCommand(words: readonly string[]): Parsed {
  if (words[0] === 'list') return readList(words.slice(1));
  if (words[0] === 'link') return readLink(words.slice(1));
  if (words[0] === 'handled') return readHandled(words.slice(1));
  const read = readFlagWords(words, ['level']);
  if ('message' in read) return refuse(read.message);
  const level = new Map(read.flags).get('level') ?? 'info';
  if (!isFrictionLevel(level)) return refuse(`--level is one of ${FRICTION_LEVELS.join(', ')}`);
  const text = read.positional.join(' ').trim();
  return text === '' ? refuse(FEEDBACK_USAGE) : { ok: true, command: { verb: 'send', level, text } };
}
