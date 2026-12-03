import { FRICTION_KINDS, FRICTION_LEVELS, isFrictionKind, isFrictionLevel, type FrictionLevel } from '../../shared/friction/friction-entry';
import { FEEDBACK_LIST_LIMIT, sinceTime, type FrictionFilter } from '../../shared/friction/friction-list';
import { readFlagWords } from '../command/flags';

// The `feedback` command's words (docs/friction): an agent saying what got in its way, and the log read
// back for a research card. The feedback_ tools of the dashboard MCP server run it.

export const FEEDBACK_USAGE = `feedback — what got in an agent's way, kept in the app's friction log beside the app's own refusals

  feedback [--level info|warn|error] <text>
      info (the default) a suggestion or a wish, warn something confusing or a refusal you believe was
      wrong and worked around, error something broken that stopped the work. The pane, project, card
      and session are attached for you.
  feedback list [--since <date>] [--level <level>] [--kind <kind>] [--project <name>] [--limit <n>]
      the newest ${FEEDBACK_LIST_LIMIT} entries kept (--limit for more), with counts per level and kind over
      every one the filters match; --since narrows it to a date (local) or time on.
      Kinds: ${FRICTION_KINDS.join(', ')}.`;

// Said in every session's system prompt (dispatch.ts): agents rarely complain on their own, so they are
// told when it is wanted and when it is not.
export const FEEDBACK_PROMPT = 'When a dashboard command confused you, refused something you believe was right, or lacked'
  + ' something you needed, say so with `node "$DASHBOARD_COMMAND" feedback [--level info|warn|error] "<text>"` (or'
  + ' the feedback tool); never for progress notes.';

export type FeedbackCommand =
  | { verb: 'send'; level: FrictionLevel; text: string }
  | { verb: 'list'; filter: FrictionFilter; limit: number };

type Parsed = { ok: true; command: FeedbackCommand } | { ok: false; message: string };

const refuse = (message: string): Parsed => ({ ok: false, message });

function readList(words: readonly string[]): Parsed {
  const read = readFlagWords(words, ['since', 'level', 'kind', 'project', 'limit']);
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
  return { ok: true, command: { verb: 'list', filter: { level, kind, project: flags.get('project') ?? null, since }, limit } };
}

// `list` first is the read; anything else is feedback, its words the text and `--level` anywhere among them.
export function parseFeedbackCommand(words: readonly string[]): Parsed {
  if (words[0] === 'list') return readList(words.slice(1));
  const read = readFlagWords(words, ['level']);
  if ('message' in read) return refuse(read.message);
  const level = new Map(read.flags).get('level') ?? 'info';
  if (!isFrictionLevel(level)) return refuse(`--level is one of ${FRICTION_LEVELS.join(', ')}`);
  const text = read.positional.join(' ').trim();
  return text === '' ? refuse(FEEDBACK_USAGE) : { ok: true, command: { verb: 'send', level, text } };
}
