import type { EffortLevel } from '@anthropic-ai/claude-agent-sdk';
import { turnUnderWay } from '../../shared/chat/chat-events';
import { rateLimitNotice } from '../../shared/chat/chat-notices';
import type { ChatPreferences } from '../../shared/app/bridge';
import { conversationChange } from '../../shared/chat/chat-transcript';
import { isRecord } from '../../shared/app/is-record';
import type { SlotConversation } from './slot-conversation';
import type { ScreenSession } from './chat-sessions';

// The rules main's session keeps by, with nothing running: which of its messages reach the screens,
// how the choices made on the screen (/model, /effort, /fast, the mode) survive a report and a
// restart, and which conversation a page's session opens on or goes on in. chat-sessions.ts holds
// the sessions that follow them.

// The messages the pane reads. The rest — a hook's progress lines (it is named when it starts), task
// updates, and of the streamed events everything but a block starting, text, thinking or tool input
// arriving and a message's closing usage — are left on this side of the wire rather than sent to every
// screen on every token. Tool input and the usage are the working line's count. A prompt's lifecycle
// says when one sent while Claude was busy is taken or withdrawn. A subagent's stream is left out too:
// the pane draws its steps once each arrives whole. A rate limit event goes only when it says a limit
// is near or hit: most say the plan is fine, one each time its percentage moves. A session state goes
// only when it is idle, which the pane needs for a prompt that ran no turn: it reads a turn's start off
// its init.
const RELAYED = new Set(['assistant', 'user', 'result', 'system', 'prompt_suggestion', 'command_lifecycle']);
const RELAYED_STREAM = new Set(['content_block_start', 'message_delta', 'text_delta', 'thinking_delta', 'input_json_delta']);

export function relayed(message: Record<string, unknown>): boolean {
  if (message.type === 'rate_limit_event') return rateLimitNotice(message) !== null;
  if (turnUnderWay(message) === true) return false;
  if (message.type !== 'stream_event') return RELAYED.has(String(message.type)) && message.subtype !== 'hook_progress';
  if (typeof message.parent_tool_use_id === 'string') return false;
  const event = isRecord(message.event) ? message.event : {};
  const delta = isRecord(event.delta) ? event.delta.type : undefined;
  return RELAYED_STREAM.has(String(event.type)) || RELAYED_STREAM.has(String(delta));
}

// The part of a change that goes through the session's flag layer, only the keys it names. An effort
// of null goes back to the model's default.
export function flagSettingsOf(change: ChatPreferences): { effortLevel?: EffortLevel | null; fastMode?: boolean } {
  return { ...('effort' in change && { effortLevel: change.effort ?? null }), ...(change.fast !== undefined && { fastMode: change.fast }) };
}

// What a restarted session is told through the flag layer about what was chosen before the restart.
// Auto effort: the effort option cannot say null, and a session started without it runs at the
// settings file's level. Fast mode, whenever chosen: it has no query option at all. Any other effort
// rides the query option already. A fast mode the session only reported is not in `chosen`, so a
// restart leaves it to the settings file rather than pinning it over them.
export function replayedFlagSettings(chosen: ChatPreferences | undefined): ReturnType<typeof flagSettingsOf> {
  return flagSettingsOf({ ...(chosen?.effort === null && { effort: null }), fast: chosen?.fast });
}

// What a report from the session changes. Its permission mode becomes the choice, since the session
// is on it now and a restart should stay there. Its fast mode is kept apart, so a restart does not
// replay it over the settings file as if it had been chosen.
export function afterReport(chosen: ChatPreferences | undefined, reported: ChatPreferences): { chosen: ChatPreferences; reportedFast?: boolean } {
  return { chosen: { ...chosen, ...(reported.permissionMode && { permissionMode: reported.permissionMode }) }, ...(reported.fast !== undefined && { reportedFast: reported.fast }) };
}

// What a screen opening the page starts from: the choices made, with the fast mode the session last
// reported over them, since that is what it is on now.
export function shownPreferences(chosen: ChatPreferences | undefined, reportedFast: boolean | undefined): ChatPreferences {
  return { ...chosen, ...(reportedFast !== undefined && { fast: reportedFast }) };
}

// The conversation a session message says the session is running now: an init's id, whether or not
// it is the one remembered (a resume keeps the same id), null after a /clear, undefined for any other.
export function runningConversation(message: Record<string, unknown>): string | null | undefined {
  return conversationChange(message, undefined).remember;
}

// Per project, the session that last reported its conversation running. Only that one reports the end,
// so a session closed by a new conversation does not clear the one that replaced it.
export function conversationReporter<S>(): { report(projectPath: string, session: S): void; ended(projectPath: string, session: S): boolean } {
  const reporters = new Map<string, S>();
  return {
    report: (projectPath, session) => void reporters.set(projectPath, session),
    ended(projectPath, session) {
      if (reporters.get(projectPath) !== session) return false;
      reporters.delete(projectPath);
      return true;
    },
  };
}

// What a project's main session opens on. The conversation the terminal main left wins over one the
// old Claude view remembered: it was the project's main, the one its workers report to, and `adopt`
// only arrives on the first launch after main became the screen. Auto mode, as the terminal main ran
// in, unless the screen has already chosen another.
export function mainSessionStart(
  remembered: string | undefined, adopt: string | undefined, kept: ChatPreferences | undefined,
): { resume: string | undefined; preferences: ChatPreferences } {
  return { resume: adopt ?? remembered, preferences: { ...kept, permissionMode: kept?.permissionMode ?? 'auto' } };
}

// What a change of conversation does: the id to go on in, undefined for a new conversation, or a cut a
// /rewind left. `from` is the slot's conversation read before any await, `now` the screen read at the
// change: a screen closed since does nothing, rather than be read again as main's page. A screen opened by hand
// never touches main's state, which is kept per project and so shared with the screen: it saves the id
// as its own (null for a new one), or goes on in a copy cut there now. The page's main remembers the
// id, or forgets it, or holds the cut until its next prompt.
export type NextConversation =
  | { nothing: true } | { carryOnIn: string | null } | { fork: string } | { remember: string | undefined } | { cut: string };

export function nextConversation(
  from: SlotConversation, now: ScreenSession | undefined, next: string | undefined | { cutAt: string },
): NextConversation {
  if (from.screen !== now) return { nothing: true };
  if (typeof next === 'object') return from.remembers ? { cut: next.cutAt } : { fork: next.cutAt };
  return from.remembers ? { remember: next } : { carryOnIn: next ?? null };
}

