import { baseName } from '../app/base-name';
import { tagged, unescaped, withoutTag } from './chat-tags';
import { isRecord, stringOrEmpty } from '../app/is-record';

// A message the session's user turn holds that nobody typed: Claude Code injects them — a background
// agent finishing, a subagent's report, a message from another session — and marks each with an
// `origin` whose kind is anything but `human`. Drawn as one folded line, named for what it is, rather
// than as the person's own words in raw tags. A kind this list does not know still folds, under its
// own name, so a new one reads as an event the day it appears.

// Tags a notification carries that are its title or its plumbing, not something to read.
const HIDDEN_TAGS = new Set(['summary', 'task-id', 'tool-use-id']);

// `startsTurn` marks a message that opens a turn of its own, as a prompt does: anything with an origin,
// never a skill's instructions, which sit inside the turn that loaded them.
export type InjectedMessage = { title: string; body: string; startsTurn?: true };

const TASK_FINISHED = 'A background task finished';

// A tag or kind as a label: `output-file` reads `Output file`.
function named(kind: string): string {
  const label = kind.replace(/[-_]/g, ' ');
  return label.charAt(0).toUpperCase() + label.slice(1);
}

// The session a message from another session names as its sender, or undefined for any other origin.
function peerSender(origin: unknown): string | undefined {
  if (!isRecord(origin) || origin.kind !== 'peer') return undefined;
  return [origin.name, origin.from].find((value): value is string => typeof value === 'string');
}

// Whether a session state message says a turn is under way: running or waiting on a permission
// answer, not idle, which comes after the turn's result, or with none for a prompt that ran no turn.
// Undefined for any other message, and for every message of a session not started with
// CLAUDE_CODE_EMIT_SESSION_STATE_EVENTS.
export function turnUnderWay(message: Record<string, unknown>): boolean | undefined {
  if (message.type !== 'system' || message.subtype !== 'session_state_changed') return undefined;
  return message.state === 'running' || message.state === 'requires_action';
}

// The key of the prompt a session message says the session has, or null. Any word past `queued` says so,
// one already in the conversation it resumed included; `queued` is still lost with the session, and a
// withdrawal is heard from its own answer.
export function takenPrompt(message: Record<string, unknown>): string | null {
  if (message.type !== 'command_lifecycle' || message.state === 'queued' || message.state === 'cancelled') return null;
  return typeof message.command_uuid === 'string' ? message.command_uuid : null;
}

// What a user message is when Claude Code injected it, or null when a person typed it. A message with
// no origin is a person's: text pasted from elsewhere can hold the same tags, and must stay theirs.
export function injectedMessage(origin: unknown, text: string): InjectedMessage | null {
  if (!isRecord(origin) || typeof origin.kind !== 'string' || origin.kind === 'human') return null;
  if (origin.kind === 'task-notification') {
    // A scheduled run or a coordinator's message comes as a task notification too, told apart by its
    // subkind, and carries no summary of a task that finished.
    const summary = tagged(text, 'summary');
    const result = tagged(text, 'result');
    const fallback = origin.subkind ? named(String(origin.subkind)) : TASK_FINISHED;
    // With no result, every other tag inside the notification stands in, one paragraph each, since
    // markdown folds a single newline into a space — a command's status and output file, a Monitor
    // event, the note on why a workflow stopped. The envelope itself, and a reminder the harness
    // appends after it, are never shown: an empty body beats raw tags.
    const inside = tagged(text, 'task-notification');
    const fields = [...(inside ?? '').matchAll(/<([a-z-]+)>([\s\S]*?)<\/\1>/g)]
      .filter(([, tag, value]) => !HIDDEN_TAGS.has(tag) && value.trim())
      .map(([, tag, value]) => `${named(tag)}: ${value.trim()}`);
    return {
      title: summary ? unescaped(summary.trim()) : fallback,
      body: unescaped((result ?? (inside === undefined ? text : fields.join('\n\n'))).trim()),
    };
  }
  if (origin.kind === 'peer') {
    const sender = peerSender(origin) ?? 'another session';
    // With no body of its own, the message is the text inside its envelope. A subagent's hand-back is
    // a preamble, then the report with every line indented by two spaces; any other message keeps its
    // own indentation.
    const body = typeof origin.body === 'string' ? origin.body : tagged(text, 'agent-message') ?? text;
    const report = /The report follows:\n([\s\S]*)$/.exec(body);
    return { title: `Message from ${sender}`, body: (report ? report[1].replace(/^ {2}/gm, '') : body).trim() };
  }
  return { title: origin.kind ? `${named(origin.kind)} message` : 'A message', body: text.trim() };
}

// A background task's end as the live stream tells it: a system message, where a saved session holds
// the notification injectedMessage reads, which this words the same way.
export function notifiedTask(message: Record<string, unknown>): InjectedMessage {
  const fields = ([['output-file', message.output_file], ['status', message.status]] as const)
    .map(([tag, value]) => [tag, stringOrEmpty(value).trim()] as const)
    .filter(([, value]) => value)
    .map(([tag, value]) => `${named(tag)}: ${value}`);
  return { title: stringOrEmpty(message.summary).trim() || TASK_FINISHED, body: fields.join('\n\n') };
}

// A turn the session started by itself with no task's end heard: a message from another session or a
// scheduled run, which the live stream names nowhere.
export const WOKEN: InjectedMessage = { title: 'A message woke the session', body: '' };

// What Claude Code adds to a message for its own use and nobody reads: reminders, the caveat a local
// command leaves, a pasted image's source path, the coordinate note after Claude reads a large image.
// Taken out before deciding whether anything is left.
const PLUMBING_TAGS = ['system-reminder', 'local-command-caveat'];
const IMAGE_NOTES = /\[Image: (?:source:|original) [^\]]*\]/g;

function withoutPlumbing(text: string): string {
  return PLUMBING_TAGS.reduce(withoutTag, text).replace(IMAGE_NOTES, '').trim();
}

// Whether a message is nothing but plumbing. Hidden as written only when Claude Code marked it as its own.
export function onlyPlumbing(text: string): boolean {
  return text.trim() !== '' && withoutPlumbing(text) === '';
}

// Text Claude Code wrote into the conversation as instructions to Claude rather than as anything said:
// a skill's body once it loads, or the prompt a slash command expands to. Folded under the skill's
// name, or as plain instructions, so a page of them never reads as something you typed. Not every one
// is a command's prompt: Claude Code also writes notes in the middle of a reply this way, such as one
// cut off at the output limit, so these never start a turn of their own.
// 'hidden' when nothing but plumbing is left.
function instructionsMessage(text: string, skill: string | undefined): InjectedMessage | 'hidden' {
  const body = withoutPlumbing(text);
  if (body === '') return 'hidden';
  const directory = /^Base directory for this skill: (\S+)/.exec(body)?.[1];
  const name = skill ?? (directory ? baseName(directory) : undefined);
  return { title: name ? `${name} skill` : 'Instructions', body };
}

// A user message nobody typed, as the one line it folds to, 'hidden' for one with nothing to read, or
// null for a person's own. Two markers say Claude Code wrote it: an `origin` (injectedMessage), and
// `meta` — marked isMeta in a saved session, isSynthetic in a live one — for instructions it wrote
// for Claude. `skill` is the skill a Skill call loaded, when the message answers one.
export function notTypedMessage(origin: unknown, meta: boolean, text: string, skill: string | undefined): InjectedMessage | 'hidden' | null {
  const injected = injectedMessage(origin, text);
  if (injected) return { ...injected, startsTurn: true };
  return meta ? instructionsMessage(text, skill) : null;
}
