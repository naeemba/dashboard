import type { PermissionMode } from '@anthropic-ai/claude-agent-sdk';
import type { ChatContent, ChatPreferences } from '../app/bridge';
import { localCommandOutput, shellExchange, typedCommand } from './chat-commands';
import { notifiedTask, notTypedMessage, turnUnderWay, WOKEN, type InjectedMessage } from './chat-events';
import { rateLimitNotice, retryNotice } from './chat-notices';
import { applyTaskMessage, messageUsage, quiet, withCalls, type AgentUsage, type ChatTasks } from './chat-tasks';
import { finishedAfter, handedBack, keptConversations, resultUsage, type FinishedTask } from './chat-agents';
import { hookFailure, runningHook } from './chat-hooks';
import type { FileChange } from '../agents/agent-record';
import { isRecord, stringOrEmpty } from '../app/is-record';
import { timeOf } from '../app/age';
import type { PermissionAsk } from './chat-elicitation';
import { cacheUseOf, type CacheUse } from '../usage/cache-warmth';
import { tokensOf } from '../usage/usage';
import { isDoneReport } from '../workers/done-report';
import { isHeldNotices } from './held-notices';
import { MAYBE_REPEATED, sessionMessage, sessionMessageTitle } from './session-message';
import { jobResult, resultTitle, type JobResult } from '../jobs/job-result';
import { withJobResult } from './chat-job-results';

// A prompt sent while Claude was busy, waiting in the session's own queue under the id main stamped
// it with. The session reports each one's lifecycle by that id: queued, then started (the next turn
// took it, or the running one folded it in) and completed, or cancelled when it was withdrawn first.
export type QueuedPrompt = { id: string; content: ChatContent };

// What main sends the chat pane, one per thing that happened in its session. `message` is an
// SDKMessage as the Agent SDK yields it, or a line of a saved session read back for a resume; the two
// are the same shape where this file reads them, and everything is read as maybe missing.
export type ChatEvent =
  | { kind: 'message'; message: Record<string, unknown> }
  // A prompt sent from any screen. The session does not echo one back, so main does, and every screen
  // shows what was asked rather than only the one it was typed on. `id` is the uuid main stamped it
  // with, which the session's command_lifecycle messages name it by.
  | { kind: 'prompt'; content: ChatContent; id: string }
  // A model or permission mode a screen picked, so every screen's foot says the same.
  | { kind: 'configured'; change: ChatPreferences }
  | { kind: 'ask'; ask: PermissionAsk }
  // A question main stopped waiting on: the turn was interrupted, or the session ended under it.
  | { kind: 'ask-gone'; id: string }
  // A new conversation started from any screen: every screen clears the old one. `sessionGoesOn` marks
  // the session's own /clear, where the process, and the prompts queued in it, carry on.
  | { kind: 'reset'; sessionGoesOn?: true }
  | { kind: 'ended'; error: string | null }
  // A line the app says on the screen about something it did to the session: an idle compaction.
  | { kind: 'notice'; text: string };

// The images the API takes, and so the only ones a pasted image is sent as.
const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'] as const;
export type ImageType = typeof IMAGE_TYPES[number];
export const isImageType = (type: string): boolean => (IMAGE_TYPES as readonly string[]).includes(type);

// The API refuses an image whose base64 is over 5 MB, so a bigger paste would only end the turn in an
// error. The cap is on all of a prompt's images together, which also keeps a prompt sent from the
// second screen under the host's frame limit (MAX_FRAME_BYTES).
const IMAGE_LIMIT = 5 * 1024 * 1024;
// The limit as the refusal notice says it.
export const IMAGE_LIMIT_SHOWN = `${IMAGE_LIMIT / 1024 / 1024} MB`;
export function imagesFit(base64Lengths: number[]): boolean {
  return base64Lengths.reduce((sum, length) => sum + length, 0) <= IMAGE_LIMIT;
}

export type ChatImage = { mediaType: string; data: string };

export function imageDataUrl(picture: ChatImage): string {
  return `data:${picture.mediaType};base64,${picture.data}`;
}

// A tool's output past this is cut when it arrives. A `cat` of a lockfile is a hundred thousand
// lines nobody reads in a chat, and the transcript would hold every one for the whole session.
const RESULT_LIMIT = 20_000;
export type ToolResult = { text: string; images: ChatImage[]; isError: boolean };

// One block of the conversation as the pane draws it. An entry is replaced, never edited, when it
// changes — a tool call getting its result — so the view can tell what to redraw by asking whether the
// object at a position is still the one it drew.
export type ChatEntry =
  // `ran` marks the line of a command run with `!`: drawn as typed, but never recalled by Up, since this
  // screen would send it to Claude as a prompt.
  | { kind: 'user'; text: string; images: ChatImage[]; ran?: true } & Stamp
  | { kind: 'text'; text: string } & Stamp
  // `steps` is what a subagent the call started has done so far, its own conversation folded the same
  // way, and `usage` its count so far, kept once it finishes (chat-agents.ts). `job` is the result of the
  // job the call registered, once it is typed in (chat-job-results.ts). An agent over ACP says itself what
  // the call is `about` and which `changes` it made, where Claude's are read off the input.
  | { kind: 'tool'; id: string; name: string; input: Record<string, unknown>; result: ToolResult | null; steps?: ChatEntry[]; usage?: AgentUsage; job?: JobResult; about?: string; changes?: FileChange[] }
  // `at` on a notice that came as a message of its own: a slash command's output, a worker's report,
  // the held notices.
  | { kind: 'notice'; text: string } & Stamp
  // What a command run with `!` printed. The command itself is a user entry, `! git push`.
  | { kind: 'shell'; text: string }
  // A message Claude Code put in the conversation rather than a person (chat-events.ts), or Claude's
  // thinking, folded to its title. `startsTurn` when the message opens a turn, as a prompt does.
  // `verbatim` is a failed hook's: what it printed, drawn as terminal text rather than markdown. `job`
  // is a job's result the app typed in, drawn as that job's card; `drawnOnCall` once the card of the call
  // that registered the job took it, when it is not drawn at all.
  | { kind: 'event'; title: string; body: string; startsTurn?: true; verbatim?: true; job?: JobResult; drawnOnCall?: true };

// Where a turn starts: a prompt, a command run with `!`, a message that opens a turn as one does, or a
// worker's notice or the app's held block, which reach the session as a message of their own and wake
// main as a prompt does, though the screen draws them as notices. Every view that splits the
// conversation into turns splits it here, so they agree.
export function opensTurn(entry: ChatEntry): boolean {
  if (entry.kind === 'notice') return isHeldNotices(entry.text) || isDoneReport(entry.text);
  return entry.kind === 'user' || (entry.kind === 'event' && entry.startsTurn === true);
}

// When a message was written and the model that wrote it, as far as the message says: drawn above
// it (chat-stamp.ts). A saved line and a live message both carry the time; only Claude's carry a model.
export type Stamp = { at?: number; model?: string };

function stampOf(message: Record<string, unknown>, inner: Record<string, unknown>): Stamp {
  const at = timeOf(text(message.timestamp));
  const model = text(inner.model);
  // Claude Code's own notices (a session limit, an API error) say `<synthetic>`: no model wrote them.
  return { ...(at === undefined ? {} : { at }), ...(model && model !== '<synthetic>' ? { model } : {}) };
}

export type Transcript = {
  entries: ChatEntry[];
  // The text block being streamed. It is shown under the entries and dropped when the finished
  // message arrives, which carries the same text whole.
  live: string;
  // From a turn's start, a prompt sent or the init of one the session starts by itself, to its result,
  // or to the session's idle for a prompt that ran no turn.
  // What Escape has something to interrupt in.
  busy: boolean;
  // The model the session says it is on, for the foot line until a model is picked there.
  model: string | null;
  // The Claude Code version the session runs, for the status line.
  version: string | null;
  // The working line's token count (turnTokens). `output` is the real output tokens of the running
  // turn's finished messages, as each message's usage says; `reported` is the last usage the message
  // in flight sent, folded into `output` when the next message starts; `streamed` is what the message
  // in flight has streamed so far, text, thinking and tool input alike, in characters; `subagents` is
  // what the turn's subagents wrote, in characters, since main gets no stream of theirs and their
  // messages' usage is only the count at the message's start. And whether the block streaming now is
  // thinking.
  output: number;
  reported: number;
  streamed: number;
  subagents: number;
  thinking: boolean;
  // When the running turn began, for the working line's seconds; null with no turn. Kept here rather
  // than in the view, so a question mid-turn does not start the clock over.
  started: number | null;
  // The agents, workflows and background commands running now (chat-tasks.ts), and those that ended
  // this conversation, newest first (chat-agents.ts).
  tasks: ChatTasks;
  finished: FinishedTask[];
  // Each subagent's whole conversation so far, by the id of the tool call that started it, for the
  // agents key's view of it; the call's own steps keep only its lines. Only what arrived while the
  // screen was open, and only the newest started KEPT_CONVERSATIONS and any still running: a saved
  // session keeps a subagent's conversation in a file of its own.
  agents: Record<string, ChatEntry[]>;
  // The hook running now, for the working line (chat-hooks.ts); null with none.
  hook: string | null;
  // Prompts sent while a turn ran, drawn grey under the conversation until the session takes them.
  queued: QueuedPrompt[];
  // Background tasks that ended while no turn ran, waiting for the init of the turn they woke, which
  // they open. One the session never acts on, a task stopped from the strip, is dropped at the next init.
  notified: InjectedMessage[];
  // What Claude guesses you will ask next, sent after a turn's result; null once anything starts the
  // next turn. Drawn in the empty box, and Tab puts it there.
  suggestion: string | null;
  // The last request of this conversation's own that wrote or read the prompt cache, for the status
  // line's warm or cold (cache-warmth.ts); null until a reply says. A subagent's replies are its own
  // cache, so they are not counted.
  cache: CacheUse | null;
  // What each of Claude's own messages read and wrote, as its usage says, for the context popup's
  // largest turns (chat-context-levels.ts). `after` is how many entries there were once the message was
  // folded in, so a reading belongs to the turn holding the entry before it.
  readings: Reading[];
};

// `input` is what the message read, cached or not; `total` adds what it wrote.
export type Reading = { after: number; input: number; total: number };

function readingOf(usage: unknown, after: number): Reading | null {
  if (!isRecord(usage) || typeof usage.input_tokens !== 'number') return null;
  const total = tokensOf(usage);
  return { after, input: total - (typeof usage.output_tokens === 'number' ? usage.output_tokens : 0), total };
}

// A turn's count before anything has come down.
const UNCOUNTED = { output: 0, reported: 0, streamed: 0, subagents: 0, thinking: false } as const;

export const EMPTY_TRANSCRIPT: Transcript = {
  entries: [], live: '', busy: false, model: null, version: null, ...UNCOUNTED, started: null, tasks: [], finished: [], agents: {}, hook: null, suggestion: null, queued: [], notified: [], cache: null, readings: [],
};

// No turn running: nothing streaming, nothing counted.
const IDLE = { live: '', busy: false, ...UNCOUNTED, started: null, hook: null, suggestion: null } as const;

// A tool's input streams as JSON: a Write streams the whole file, and Claude Code counts it.
const STREAMED_DELTAS: Record<string, string> = { text_delta: 'text', thinking_delta: 'thinking', input_json_delta: 'partial_json' };

// The running turn's output so far: the finished messages' real count, and the one in flight and what
// subagents wrote taken as four characters a token, the estimate Claude Code shows until a message's
// usage arrives.
export function turnTokens(transcript: Transcript): number {
  return transcript.output + transcript.reported + Math.round((transcript.streamed + transcript.subagents) / 4);
}

// The characters a whole message wrote, counted as the stream would have: text, thinking, tool input.
function writtenLength(content: unknown): number {
  return blocksOf(content).reduce((sum, block) => sum + text(block.text).length + text(block.thinking).length
    + (block.type === 'tool_use' ? JSON.stringify(block.input ?? {}).length : 0), 0);
}

// A message's usage, in each of its message_deltas, is cumulative for that message, so it replaces the
// estimate of what the message streamed and any usage the message sent before.
function finished(transcript: Transcript, usage: unknown): Transcript {
  if (!isRecord(usage) || typeof usage.output_tokens !== 'number') return transcript;
  return { ...transcript, reported: usage.output_tokens, streamed: 0 };
}

const text = stringOrEmpty;

function image(block: Record<string, unknown>): ChatImage | null {
  const source = block.source;
  if (!isRecord(source) || source.type !== 'base64') return null;
  return { mediaType: text(source.media_type), data: text(source.data) };
}

function blocksOf(content: unknown): Record<string, unknown>[] {
  if (typeof content === 'string') return [{ type: 'text', text: content }];
  return Array.isArray(content) ? content.filter(isRecord) : [];
}

// A message's text blocks, joined.
function textOf(content: unknown): string {
  return blocksOf(content).filter((part) => part.type === 'text').map((part) => text(part.text)).join('\n');
}

export const cutOutput = (said: string): string =>
  (said.length > RESULT_LIMIT ? `${said.slice(0, RESULT_LIMIT)}\n… ${said.length - RESULT_LIMIT} more characters` : said);

function toolResult(block: Record<string, unknown>): ToolResult {
  const blocks = blocksOf(block.content);
  const said = textOf(block.content);
  return {
    text: cutOutput(said),
    images: blocks.filter((part) => part.type === 'image').map(image).filter((part) => part !== null),
    isError: block.is_error === true,
  };
}

// An Agent call's result ends with the agent's final count, which is all a conversation read back has.
// It is read from the whole result, since a long report's end, where the count sits, is cut.
function withResult(entries: ChatEntry[], id: string, result: ToolResult, usage: AgentUsage | null): ChatEntry[] {
  return entries.map((entry) => {
    if (entry.kind !== 'tool' || entry.id !== id) return entry;
    const answer = handedBack(entry.name, entry.input, result.text);
    return answer === null ? { ...entry, result, ...(usage && { usage }) } : { kind: 'text', text: answer };
  });
}

function assistant(transcript: Transcript, content: unknown, stamp: Stamp): Transcript {
  const entries = transcript.entries.slice();
  for (const block of blocksOf(content)) {
    if (block.type === 'text' && text(block.text).trim()) entries.push({ kind: 'text', text: text(block.text), ...stamp });
    // Thinking folds to one line, like a message Claude Code injected. A redacted block, or one whose
    // display was omitted, has no text and draws nothing.
    if (block.type === 'thinking' && text(block.thinking).trim()) entries.push({ kind: 'event', title: 'Thinking', body: text(block.thinking) });
    if (block.type === 'tool_use') {
      entries.push({
        kind: 'tool', id: text(block.id), name: text(block.name),
        input: isRecord(block.input) ? block.input : {}, result: null,
      });
    }
  }
  return { ...transcript, entries, live: '' };
}

// What the session writes into the conversation in the user's name when a turn is stopped: drawn as
// the notice the stop is, not as something you said.
const INTERRUPTED = /^\[Request interrupted by user/;
const STOPPED = { kind: 'notice', text: 'Stopped.' } satisfies ChatEntry;

function user(transcript: Transcript, content: unknown, stamp: Stamp): Transcript {
  let entries = transcript.entries;
  const said: string[] = [];
  const images: ChatImage[] = [];
  let ran = false;
  for (const block of blocksOf(content)) {
    if (block.type === 'tool_result') entries = withResult(entries, text(block.tool_use_id), toolResult(block), resultUsage(textOf(block.content)));
    if (block.type === 'text' && INTERRUPTED.test(text(block.text))) entries = [...entries, STOPPED];
    else if (block.type === 'text') {
      // A slash command's output, the app telling main a worker stopped, the notices it held for this
      // message, or its mark on one that may be a repeat, is the notice it is, not something you said.
      const body = text(block.text);
      const printed = localCommandOutput(body) ?? (isDoneReport(body) || isHeldNotices(body) || body === MAYBE_REPEATED ? body : null);
      if (printed !== null) {
        if (printed) entries = [...entries, { kind: 'notice', text: printed, ...stamp }];
        continue;
      }
      // A job's result opens a turn as a prompt does, though nobody typed it. The call that registered
      // the job takes it when it is in this conversation.
      const job = jobResult(body);
      if (job) {
        const withResult = withJobResult(entries, job);
        entries = [...(withResult ?? entries), { kind: 'event', title: resultTitle(job), body, startsTurn: true, job, ...(withResult ? { drawnOnCall: true as const } : {}) }];
        continue;
      }
      const message = sessionMessage(body);
      if (message) {
        entries = [...entries, { kind: 'event', title: sessionMessageTitle(message.sender), body: message.said, startsTurn: true }];
        continue;
      }
      const shell = shellExchange(text(block.text));
      if (shell?.kind === 'output') entries = [...entries, { kind: 'shell', text: shell.text }];
      if (shell?.kind === 'input') ran = true;
      if (shell?.kind !== 'output') said.push(shell?.text ?? typedCommand(text(block.text)) ?? text(block.text));
    }
    if (block.type === 'image') {
      const picture = image(block);
      if (picture) images.push(picture);
    }
  }
  if (said.length > 0 || images.length > 0) entries = [...entries, { kind: 'user', text: said.join('\n'), images, ...(ran ? { ran: true as const } : {}), ...stamp }];
  return { ...transcript, entries };
}

function streamed(transcript: Transcript, event: unknown): Transcript {
  if (!isRecord(event)) return transcript;
  if (event.type === 'content_block_start') {
    const block = isRecord(event.content_block) ? event.content_block : {};
    // A block starts only after the last message's deltas, so its usage is final and joins the turn's.
    const output = transcript.output + transcript.reported;
    return { ...transcript, live: '', output, reported: 0, thinking: block.type === 'thinking' || block.type === 'redacted_thinking' };
  }
  if (event.type === 'message_delta') return finished(transcript, event.usage);
  const delta = event.delta;
  if (event.type !== 'content_block_delta' || !isRecord(delta) || typeof delta.type !== 'string') return transcript;
  const field = STREAMED_DELTAS[delta.type];
  if (!field) return transcript;
  const piece = text(delta[field]);
  const live = delta.type === 'text_delta' ? transcript.live + piece : transcript.live;
  return { ...transcript, live, streamed: transcript.streamed + piece.length };
}

// A stopped turn says so once: the session has usually written its own stop into the conversation
// already, just before the result.
// The SDK's own diagnostic in a result's errors, `[ede_diagnostic] result_type=...`, says how the turn
// ended for whoever debugs the SDK, not what went wrong for you, and is left out.
const DIAGNOSTIC = /^\[ede_diagnostic\]/;

function resultNotice(message: Record<string, unknown>, last: ChatEntry | undefined): string | null {
  if (message.subtype === 'success' && message.is_error !== true) return null;
  const errors = Array.isArray(message.errors) ? message.errors.map(String).filter((error) => !DIAGNOSTIC.test(error)) : [];
  if (errors.length > 0) return errors.join('\n');
  if (message.subtype === 'error_during_execution') return last?.kind === 'notice' && last.text === STOPPED.text ? null : STOPPED.text;
  return text(message.result) || text(message.subtype) || 'The turn ended with an error.';
}

// The skill a Skill call loaded, read off the call the instructions answer, which is a recent one.
function skillOf(entries: ChatEntry[], id: unknown): string | undefined {
  const skill = typeof id === 'string' ? callInput(entries, id)?.skill : undefined;
  return typeof skill === 'string' ? skill : undefined;
}

// A system message about the running tasks, folded into them; the same transcript for any other, so
// nothing redraws.
// An agent's count reaches the Agent call that started it as it goes.
function withTasks(transcript: Transcript, message: Record<string, unknown>): Transcript {
  // A task's call is looked for only when a message may list it for the first time, so one whose call
  // is not on screen is not looked for again on every count that follows.
  const now = Date.now();
  const applied = applyTaskMessage(transcript.tasks, message, now);
  const listing = message.subtype === 'task_started' || message.subtype === 'background_tasks_changed';
  const tasks = listing && applied !== transcript.tasks ? withCalls(applied, (id) => callInput(transcript.entries, id)) : applied;
  const finished = finishedAfter(transcript.finished, transcript.tasks, tasks, message, now);
  const call = text(message.tool_use_id);
  // A count the message leaves out stays the one the call shows.
  const counted = (entry: ToolEntry): ToolEntry => {
    const usage = messageUsage(message, entry.usage);
    const same = usage === null || (entry.usage !== undefined
      && entry.usage.tokens === usage.tokens && entry.usage.tools === usage.tools && entry.usage.seconds === usage.seconds);
    return same ? entry : { ...entry, usage };
  };
  const entries = call && messageUsage(message) ? withCall(transcript.entries, call, counted) : transcript.entries;
  if (tasks === transcript.tasks && finished === transcript.finished && entries === transcript.entries) return transcript;
  return { ...transcript, tasks, finished, entries };
}

// A system message about a hook, folded into the working line and, when it failed, the conversation;
// the same transcript for any other.
function withHook(transcript: Transcript, message: Record<string, unknown>): Transcript {
  const hook = runningHook(message);
  if (hook === undefined) return transcript;
  const failure = hookFailure(message);
  if (!failure && hook === transcript.hook) return transcript;
  const entries = failure ? [...transcript.entries, { kind: 'event' as const, ...failure, verbatim: true as const }] : transcript.entries;
  return { ...transcript, hook, entries };
}

// A user message: its tool results reach their calls, and one Claude Code wrote rather than a person
// folds to the one line it is, or to nothing.
function userMessage(transcript: Transcript, message: Record<string, unknown>): Transcript {
  const inner = isRecord(message.message) ? message.message : {};
  // Meta or synthetic and holding no tool result: a synthetic message can carry one, and it must
  // still reach its call.
  const meta = (message.isMeta === true || message.isSynthetic === true)
    && !blocksOf(inner.content).some((block) => block.type === 'tool_result');
  const folded = notTypedMessage(message.origin, meta, textOf(inner.content), meta ? skillOf(transcript.entries, message.sourceToolUseID) : undefined);
  if (folded === 'hidden') return transcript;
  if (folded) return { ...transcript, entries: [...transcript.entries, { kind: 'event', ...folded }] };
  return user(transcript, inner.content, stampOf(message, inner));
}

type ToolEntry = Extract<ChatEntry, { kind: 'tool' }>;

// The input of the call with this id, the newest first, a subagent's calls included.
function callInput(entries: ChatEntry[], id: string): Record<string, unknown> | undefined {
  for (let at = entries.length - 1; at >= 0; at--) {
    const entry = entries[at];
    if (entry.kind !== 'tool') continue;
    const input = entry.id === id ? entry.input : callInput(entry.steps ?? [], id);
    if (input) return input;
  }
  return undefined;
}

// The entries with the call `id` changed, wherever it sits: a subagent's subagent is a call in its
// starter's steps. The same entries when no call has the id or the change left it as it was.
function withCall(entries: ChatEntry[], id: string, change: (call: ToolEntry) => ToolEntry): ChatEntry[] {
  let changed = false;
  const next = entries.map((entry) => {
    if (entry.kind !== 'tool' || (entry.id !== id && !entry.steps)) return entry;
    const after = entry.id === id ? change(entry) : withSteps(entry, withCall(entry.steps ?? [], id, change));
    if (after !== entry) changed = true;
    return after;
  });
  return changed ? next : entries;
}

function withSteps(call: ToolEntry, steps: ChatEntry[]): ToolEntry {
  return steps === call.steps || (steps.length === 0 && !call.steps) ? call : { ...call, steps };
}

// A subagent's own message, in the steps of the call that started it and in its whole conversation.
function subagentMessage(transcript: Transcript, id: string, message: Record<string, unknown>): Transcript {
  const entries = withCall(transcript.entries, id, (call) => withSteps(call, stepsAfter(call.steps ?? [], message)));
  const inner = isRecord(message.message) ? message.message : {};
  const own = { ...EMPTY_TRANSCRIPT, entries: transcript.agents[id] ?? [] };
  const after = message.type === 'assistant' ? assistant(own, inner.content, stampOf(message, inner)) : userMessage(own, message);
  const subagents = transcript.subagents + (message.type === 'assistant' ? writtenLength(inner.content) : 0);
  // An agent already kept stays where it was in the order, so the oldest started is the one dropped.
  const agents = keptConversations({ ...transcript.agents, [id]: after.entries }, transcript.tasks);
  return { ...transcript, entries, subagents, agents };
}

// A step's tool output is never drawn, only whether it failed, so it is not kept. Plain text in the
// subagent's name is left out: its first is its prompt, which the call's input already shows. What
// Claude Code wrote for it, such as a skill it loaded, is one line, as it is in the main conversation.
// Its thinking is left out: folded to a step it would be a bare "Thinking" line with nothing under it.
// The same steps when the message added or changed none, so the call does not redraw.
function stepsAfter(steps: ChatEntry[], message: Record<string, unknown>): ChatEntry[] {
  const inner = isRecord(message.message) ? message.message : {};
  const subagent = { ...EMPTY_TRANSCRIPT, entries: steps };
  const said = blocksOf(inner.content).filter((block) => block.type !== 'thinking');
  const after = message.type === 'assistant' ? assistant(subagent, said, {}) : userMessage(subagent, message);
  const next = after.entries.filter((step) => step.kind !== 'user').map((step): ChatEntry => {
    if (step.kind === 'event') return { kind: 'notice', text: step.title };
    if (step.kind === 'tool' && step.result && (step.result.text || step.result.images.length > 0)) {
      return { ...step, result: { text: '', images: [], isError: step.result.isError } };
    }
    return step;
  });
  return next.length === steps.length && next.every((step, index) => step === steps[index]) ? steps : next;
}

// One message folded into the transcript. A subagent's own messages carry the id of the tool call
// that started it and go into that call's steps; only what it said and the tools it called are kept.
export function applyMessage(transcript: Transcript, message: Record<string, unknown>): Transcript {
  if (typeof message.parent_tool_use_id === 'string') {
    if (message.type !== 'assistant' && message.type !== 'user') return transcript;
    return subagentMessage(transcript, message.parent_tool_use_id, message);
  }
  const inner = isRecord(message.message) ? message.message : {};
  // A turn under way, whoever started it, is past what the last one suggested.
  if (transcript.suggestion !== null && (message.type === 'assistant' || message.type === 'user' || message.type === 'stream_event')) {
    transcript = { ...transcript, suggestion: null };
  }
  switch (message.type) {
    case 'prompt_suggestion': return { ...transcript, suggestion: text(message.suggestion).trim() || null };
    case 'assistant': {
      const stamp = stampOf(message, inner);
      const said = assistant(transcript, inner.content, stamp);
      const reading = readingOf(inner.usage, said.entries.length);
      const readings = reading ? [...transcript.readings, reading] : transcript.readings;
      return { ...said, cache: cacheUseOf(inner.usage, stamp.at, transcript.cache), readings };
    }
    case 'user': return userMessage(transcript, message);
    case 'stream_event': return streamed(transcript, message.event);
    case 'command_lifecycle': return taken(transcript, message);
    case 'result': {
      const notice = resultNotice(message, transcript.entries.at(-1));
      const entries = notice ? [...transcript.entries, { kind: 'notice', text: notice } as const] : transcript.entries;
      return { ...transcript, ...IDLE, entries };
    }
    case 'system':
      // Every turn opens with an init, the ones the session starts by itself too, after a background
      // task finishes: with no prompt sent, this is what shows Claude working.
      if (message.subtype === 'init') {
        const opening = wokenBy(transcript);
        const entries = opening.length > 0 ? [...transcript.entries, ...opening] : transcript.entries;
        return { ...transcript, entries, notified: [], ...underWay(transcript, Date.now()), model: text(message.model) || transcript.model, version: text(message.claude_code_version) || transcript.version };
      }
      // A repeat of a prompt the conversation already has runs no turn, so no result ever comes
      // (messages-decision-3). After a result this changes nothing.
      if (turnUnderWay(message) === false) return transcript.busy ? { ...transcript, ...IDLE } : transcript;
      if (message.subtype === 'compact_boundary') {
        return { ...transcript, entries: [...transcript.entries, { kind: 'notice', text: 'Conversation compacted.' }] };
      }
      if (message.subtype === 'api_retry') {
        return { ...transcript, entries: [...transcript.entries, { kind: 'notice', text: retryNotice(message) }] };
      }
      // A task that ends while no turn runs may wake the session, which live sends no message of the
      // notification's own: the turn's init draws it as the opening, as the saved notification does on
      // a resume. One that ends during a turn is told to it there; housekeeping wakes nobody.
      if (message.subtype === 'task_notification' && !transcript.busy && !quiet(message)) {
        transcript = { ...transcript, notified: [...transcript.notified, notifiedTask(message)] };
      }
      return withHook(withTasks(transcript, message), message);
    case 'rate_limit_event': {
      const notice = rateLimitNotice(message);
      if (!notice || transcript.entries.some((entry) => entry.kind === 'notice' && entry.text === notice)) return transcript;
      return { ...transcript, entries: [...transcript.entries, { kind: 'notice', text: notice }] };
    }
    default: return transcript;
  }
}

// A queued prompt joins the conversation where the session read it: started in the next turn, or
// folded into the running one, which reports it done without a start of its own. One withdrawn
// leaves the screen. A prompt this screen never queued, sent while idle, is already drawn.
function taken(transcript: Transcript, message: Record<string, unknown>): Transcript {
  const waiting = transcript.queued.find((each) => each.id === message.command_uuid);
  if (!waiting || message.state === 'queued') return transcript;
  const queued = transcript.queued.filter((each) => each !== waiting);
  if (message.state === 'cancelled') return { ...transcript, queued };
  return joinTurn({ ...transcript, queued }, waiting.content);
}

// A turn under way from `now`, counted from nothing, unless one already is, whose count goes on.
function underWay(transcript: Transcript, now: number): Partial<Transcript> {
  return transcript.busy ? {} : { ...UNCOUNTED, started: now, busy: true };
}

// What opens a turn whose init comes with no turn under way and nothing yet opening it: every prompt
// the app sends is drawn before the session reads it, a queued one starts its own turn, and a task's
// end waits for this init, which it opens; with none waiting the session started this one on a message
// with no notice of its own.
// Without an opening entry the turn's reply, and the last turn's before it, would fold into one. An
// empty screen has no turn to fold into, and /clear's init may come after its reset with no prompt.
function wokenBy(transcript: Transcript): ChatEntry[] {
  const last = transcript.entries.at(-1);
  if (transcript.busy || transcript.queued.length > 0 || !last || opensTurn(last)) return [];
  return (transcript.notified.length > 0 ? transcript.notified : [WOKEN]).map((woke) => ({ kind: 'event', ...woke, startsTurn: true }));
}

// A prompt taken into a running turn joins it, so its count goes on.
function joinTurn(transcript: Transcript, content: ChatContent): Transcript {
  const now = Date.now();
  return { ...user(transcript, content, { at: now }), suggestion: null, ...underWay(transcript, now) };
}

export function applyEvent(transcript: Transcript, event: ChatEvent): Transcript {
  if (event.kind === 'message') return applyMessage(transcript, event.message);
  // Sent while a turn runs, it waits in the session's queue rather than joining the turn; so does one
  // sent between a turn's result and the next queued prompt starting, which the session runs after it.
  if (event.kind === 'prompt' && (transcript.busy || transcript.queued.length > 0)) {
    return { ...transcript, queued: [...transcript.queued, { id: event.id, content: event.content }], suggestion: null };
  }
  if (event.kind === 'prompt') return joinTurn(transcript, event.content);
  if (event.kind === 'notice') return { ...transcript, entries: [...transcript.entries, { kind: 'notice', text: event.text }] };
  if (event.kind === 'ended') {
    const said = event.error ? `The session ended: ${event.error}` : 'The session ended.';
    // The tasks and the queued prompts went with the process that held them, and the next one never
    // reports their end: the tasks move to the finished list as ended, so an agent's conversation is
    // still listed.
    const finished = [...transcript.tasks.map((task) => ({ ...task, status: 'ended', endedAt: Date.now() })).reverse(), ...transcript.finished];
    return { ...transcript, ...IDLE, tasks: [], finished, queued: [], notified: [], entries: [...transcript.entries, { kind: 'notice', text: said }] };
  }
  return transcript;
}

// What a reset leaves on screen: nothing, unless the session goes on, when the prompts still waiting
// in it stay grey until it takes them.
export function afterReset(transcript: Transcript, event: Extract<ChatEvent, { kind: 'reset' }>): Transcript {
  return event.sessionGoesOn ? { ...EMPTY_TRANSCRIPT, queued: transcript.queued } : EMPTY_TRANSCRIPT;
}

// The permission mode a session message says the session is now in: the one it started in, which its
// settings may have set, or one it moved to by itself — a plan approved, an edit allowed with "do not
// ask again", which Claude Code answers by accepting edits for the rest of the session.
function modeOf(message: Record<string, unknown>): PermissionMode | null {
  if (message.type !== 'system' || (message.subtype !== 'init' && message.subtype !== 'status')) return null;
  return typeof message.permissionMode === 'string' ? message.permissionMode as PermissionMode : null;
}

// Whether a session message says fast mode is on: `init` and every `result` carry it, which covers a
// session already running fast from the settings file, and a model or plan without it reporting off.
// Cooldown, paused after a rate limit, is still on: the choice stands and comes back by itself.
function fastOf(message: Record<string, unknown>): boolean | null {
  const reports = message.type === 'result' || (message.type === 'system' && message.subtype === 'init');
  return reports && typeof message.fast_mode_state === 'string' ? message.fast_mode_state !== 'off' : null;
}

// What a session message changes about which conversation the page is on: `init` names the one the
// session is in, remembered when it differs; /clear's reset leaves none remembered until the next
// init, and every screen clears.
export function conversationChange(message: Record<string, unknown>, rememberedId: string | undefined): { remember?: string | null; reset: boolean } {
  if (message.type === 'conversation_reset') return { remember: null, reset: true };
  if (message.type === 'system' && message.subtype === 'init' && typeof message.session_id === 'string' && message.session_id !== rememberedId) {
    return { remember: message.session_id, reset: false };
  }
  return { reset: false };
}

// What an event says about the model, permission mode or fast mode the session is on: a choice made
// on some screen, or what the session reports.
export function preferencesOf(event: ChatEvent): ChatPreferences | null {
  if (event.kind === 'configured') return event.change;
  if (event.kind !== 'message') return null;
  return reportedPreferences(event.message);
}

// The permission mode and fast mode a session message reports, only the ones it names; null for none.
export function reportedPreferences(message: Record<string, unknown>): ChatPreferences | null {
  const mode = modeOf(message);
  const fast = fastOf(message);
  if (!mode && fast === null) return null;
  return { ...(mode && { permissionMode: mode }), ...(fast !== null && { fast }) };
}

// The conversation read back from disk, unless something has already been drawn: a prompt sent or a
// message arrived before the read came back is newer than anything in it. A failed hook's line does
// not count: a SessionStart hook can fail before a resumed conversation is read, and it goes after
// what was read instead of in place of it.
export function withEarlier(transcript: Transcript, messages: Record<string, unknown>[]): Transcript {
  if (transcript.entries.some((entry) => entry.kind !== 'event' || !entry.verbatim)) return transcript;
  const read = messages.reduce(applyMessage, { ...transcript, entries: [], readings: [] });
  const later = transcript.readings.map((reading) => ({ ...reading, after: reading.after + read.entries.length }));
  return { ...read, entries: [...read.entries, ...transcript.entries], readings: [...read.readings, ...later] };
}
