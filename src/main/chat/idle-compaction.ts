import { cacheEnds, cacheUseOf, type CacheUse } from '../../shared/usage/cache-warmth';
import { isRecord } from '../../shared/app/is-record';
import { formatTokens, tokensOf, type TokenUsage } from '../../shared/usage/usage';

// Whether a page's main is compacted now that it has sat idle with a large context
// (chat-decision-18). Claude Code compacts an idle conversation itself, but only an interactive or
// desktop one, and a main runs as the SDK's: without this, a main left an hour rewrote its whole
// context to the cache on the next notice, 3.2% of a week's tokens.

// What main's last reply left: how many tokens its context held, and its cache use.
export type MainContext = { tokens: number; cache: CacheUse | null };

// 50 of the hour-long cache's 60 minutes, as Claude Code's own idle compaction waits 90% of it: the
// compaction reads the cache while it is still there.
export const IDLE_MS = 50 * 60_000;

// `now`: the cache is warm and about to go, so the compaction reads it. `before-delivering`: the cache
// went cold with no one here (the app closed, the machine asleep), so the next notice is queued behind
// a compaction rather than rewriting the whole context.
export type IdleCompaction = 'now' | 'before-delivering' | null;

// `busy` is main mid-turn or waiting on a question. `threshold` is the setting, 0 for never.
export function idleCompaction(context: MainContext | undefined, now: number, busy: boolean, threshold: number): IdleCompaction {
  const cache = context?.cache;
  // A busy main's own turn rewrites the cache before anything queued behind it runs: nothing to save.
  if (threshold <= 0 || busy || !cache || context.tokens <= threshold) return null;
  if (now >= cacheEnds(cache)) return 'before-delivering';
  return cache.tier === '1h' && now - cache.at >= IDLE_MS ? 'now' : null;
}

// What one of the session's live messages, arriving at `at`, makes of main's context. A reply's
// context is everything it read, cached or not; a subagent's replies are its own. A compaction leaves
// the size it says, or nothing known, and nothing of it cached until the next reply, so no rule acts
// on it before then. A /clear leaves no context.
export function contextAfter(message: Record<string, unknown>, at: number, previous: MainContext | undefined): MainContext | undefined {
  if (message.type === 'conversation_reset') return undefined;
  if (typeof message.parent_tool_use_id === 'string') return previous;
  if (message.type === 'system' && message.subtype === 'compact_boundary') {
    const after = isRecord(message.compact_metadata) ? message.compact_metadata.post_tokens : undefined;
    return { tokens: typeof after === 'number' ? after : 0, cache: null };
  }
  const usage = message.type === 'assistant' && isRecord(message.message) ? message.message.usage : undefined;
  if (!isRecord(usage) || typeof usage.input_tokens !== 'number') return previous;
  const counted = usage as TokenUsage;
  return { tokens: tokensOf(counted) - (counted.output_tokens ?? 0), cache: cacheUseOf(usage, at, previous?.cache ?? null) };
}

// Main's context as the app last saved it for `conversation`, for a main the app opens again: a
// notice to one left cold while the app was closed is compacted before it too. One saved for another
// conversation, or not what the app wrote, is none.
export type SavedContext = MainContext & { conversation: string };

export function savedContext(saved: unknown, conversation: string | undefined): MainContext | undefined {
  if (!isRecord(saved) || conversation === undefined || saved.conversation !== conversation || typeof saved.tokens !== 'number') return undefined;
  const cache = isRecord(saved.cache) ? saved.cache : {};
  const { at, tier } = cache;
  const read: CacheUse | null = typeof at === 'number' && (tier === '1h' || tier === '5m') ? { at, tier } : null;
  return { tokens: saved.tokens, cache: read };
}

// What is saved at the end of a turn, for the conversation it ran in: only a known context of a
// remembered conversation.
export function contextToSave(context: MainContext | undefined, conversation: string | undefined): SavedContext | undefined {
  return context && conversation !== undefined ? { ...context, conversation } : undefined;
}

// Main's context once /compact is sent: nothing more is compacted until a reply or the compaction says
// how large it is now, so the minute timer does not queue a second one behind it.
export function contextWhileCompacting(context: MainContext | undefined): MainContext | undefined {
  return context && { ...context, tokens: 0 };
}

// What the compaction keeps, sent with /compact. A main acts on its workers' reports with only this
// summary of why it dispatched them, so their state is asked for again after.
export const COMPACTION_INSTRUCTIONS = 'Keep verbatim: the person\'s standing instructions, the decisions still open with the person, '
  + 'and the state of every worker, queue entry and pull request in flight. After this compaction, call pane status before acting on a report.';

// The line the screen shows, saying the app compacted it and why.
export function compactionNotice(kind: Exclude<IdleCompaction, null>, tokens: number): string {
  const size = `${formatTokens(tokens)} tokens`;
  return kind === 'now'
    ? `The app compacted this conversation: ${size}, idle ${IDLE_MS / 60_000} minutes, while its cache is still warm.`
    : `The app compacted this conversation before the next notice: ${size}, and its cache has gone cold.`;
}
