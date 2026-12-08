import { isRecord } from '../app/is-record';

// One line of the friction log (docs/friction): what got in an agent's way, as the app saw it (a guard's
// refusal, a job refused or failed, a memory kill, a start that failed) or as the agent said it
// (`dashboard feedback`). Shared: main and the hook write it, the manager's feedback screen and
// `feedback list` read it.

export const FRICTION_LEVELS = ['info', 'warn', 'error'] as const;
export type FrictionLevel = typeof FRICTION_LEVELS[number];

// The guards first, by the name each file gives itself, then the app's own, then the agent's.
export const FRICTION_KINDS = [
  'heavy-run', 'job-wait', 'board', 'shared-tooling', 'running-app', 'package-manager', 'worktree',
  'job-refused', 'job-failed', 'memory-kill', 'start-failed', 'feedback',
] as const;
export type FrictionKind = typeof FRICTION_KINDS[number];

// Where it happened, each field only when the writer knows it. `card` and `cardTitle` are filled in
// from the app's worktree records by the one writer (friction-log.ts), never by the caller.
export type FrictionContext = {
  project?: string; pane?: string; card?: string; cardTitle?: string; branch?: string; folder?: string; session?: string;
};

// What a writer hands over: `text` is the agent's words or the refusal as the agent read it, `command`
// the call refused or the job's command. Only feedback carries a level; an app event's is its kind's
// (eventLevel), filled in by the one writer, so no caller can file a failure as a warning.
export type FrictionDraft = FrictionContext & { text: string; command?: string }
  & ({ kind: 'feedback'; level: FrictionLevel } | { kind: Exclude<FrictionKind, 'feedback'> });
export type FrictionEntry = FrictionContext & { time: string; level: FrictionLevel; kind: FrictionKind; text: string; command?: string };

export const FRICTION_FILE = 'friction.log';
// Two files of a megabyte: a few thousand entries, years of a normal week's refusals.
export const FRICTION_FILE_COUNT = 2;
export const FRICTION_FILE_LIMIT = 1024 * 1024;

// The level an app event is written at: a refusal is a warning, something that stopped the work an error.
// Feedback carries the level the agent gave.
export function eventLevel(kind: Exclude<FrictionKind, 'feedback'>): FrictionLevel {
  return kind === 'job-failed' || kind === 'memory-kill' || kind === 'start-failed' ? 'error' : 'warn';
}

export function isFrictionLevel(value: unknown): value is FrictionLevel {
  return (FRICTION_LEVELS as readonly unknown[]).includes(value);
}

export function isFrictionKind(value: unknown): value is FrictionKind {
  return (FRICTION_KINDS as readonly unknown[]).includes(value);
}

const CONTEXT_FIELDS = ['project', 'pane', 'card', 'cardTitle', 'branch', 'folder', 'session', 'command'] as const;

// Undefined for anything that is not an entry: half a line a crash left, a line edited by hand, a level
// or kind a newer build wrote. A context field of the wrong type is left off rather than costing the line.
export function parseFrictionLine(line: string): FrictionEntry | undefined {
  let value: unknown;
  try {
    value = JSON.parse(line);
  } catch {
    return undefined;
  }
  if (!isRecord(value) || typeof value.time !== 'string' || typeof value.text !== 'string') return undefined;
  if (!isFrictionLevel(value.level) || !isFrictionKind(value.kind)) return undefined;
  const entry: FrictionEntry = { time: value.time, level: value.level, kind: value.kind, text: value.text };
  for (const field of CONTEXT_FIELDS) {
    const text = value[field];
    if (typeof text === 'string') entry[field] = text;
  }
  return entry;
}

// Newest first by the time each says, not the file's order: several processes append to it.
export function newestFirst<Item extends { time: string }>(entries: readonly Item[]): Item[] {
  return [...entries].sort((one, other) => Date.parse(other.time) - Date.parse(one.time));
}
