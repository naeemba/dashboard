import { action } from '../action';
import { isSlot } from '../input';
import { compactionNotice, idleCompaction, type IdleCompaction, type MainContext } from '../../chat/idle-compaction';

// A page's main compacted because it sat idle with a large context (chat-decision-18). Main's minute
// timer asks for `now`; a notice about to be delivered asks for `before-delivering`, before it is queued, so
// the compaction goes into main's queue ahead of it. Nothing is awaited before the compaction is sent:
// that is what puts it ahead.

export type SessionCompactPorts = {
  // Main's context as its last reply left it; undefined for a worker screen and a main not yet heard.
  context(slot: number): MainContext | undefined;
  // Mid-turn, or a question waiting.
  busy(slot: number): boolean;
  // The setting, 0 for never.
  threshold(): number;
  now(): number;
  // /compact with its instructions sent into main's queue, and the notice shown on its screen.
  compact(slot: number, notice: string): void;
};

type When = Exclude<IdleCompaction, null>;

export const sessionCompact = action<SessionCompactPorts, { slot: number; when: When }, { output: string }>('session.compact', {
  words: [],
  input: ({ slot, when }) => (
    isSlot(slot) && (when === 'now' || when === 'before-delivering') ? { slot, when } : { refused: 'the page to compact was not one the app could read' }
  ),
  async run(ports, { slot, when }) {
    const context = ports.context(slot);
    const decided = idleCompaction(context, ports.now(), ports.busy(slot), ports.threshold());
    if (!context || decided !== when) return { output: 'nothing to compact' };
    ports.compact(slot, compactionNotice(decided, context.tokens));
    return { output: 'compacted' };
  },
});
