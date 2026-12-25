import { describe, expect, it } from 'vitest';
import { writeBoard } from '../board/board-store';
import type { Board } from '../../shared/board/board';
import type { WorktreeEntry } from '../../shared/app/bridge';
import type { DraftMark } from './review-mark';
import { intoReview } from './review';
import type { LoopProgress } from './review-finished';
import type { Ended } from './pull-request-ended';
import type { ReviewPorts, ReviewSweep } from './review-flow';
import { CARD, boardWithCard, flight, ports, sweepWith } from './review-flow-fixture';

const KILLED = 'killed by SIGKILL (out of memory)';

// A card in Review whose review the sweep started in pane 0:0, and whose record says so from then on.
async function reviewing(progress: LoopProgress | null, over: Partial<ReviewPorts> = {}) {
  const { entry, projectPath } = flight(12);
  writeBoard(projectPath, intoReview(boardWithCard(12), CARD) as Board);
  let current: WorktreeEntry = entry;
  const swaps: string[] = [];
  const marked: DraftMark[] = [];
  const built: { sweep?: ReviewSweep } = {};
  const made = ports(entry, {
    retry: (id, byHand) => built.sweep?.review(id, byHand) ?? Promise.resolve(),
    worktrees: () => [current],
    loopProgress: async () => progress,
    removeWorktree: async (worktreePath) => { swaps.push(worktreePath); return { ok: true, message: '', dirty: [] }; },
    markStarted: async () => { marked.push('was ready'); return 'was ready'; },
    ...over,
  });
  const start = made.ports.startReview;
  made.ports.startReview = async (record, slot, prompt) => {
    current = { ...record, pane: 0 };
    return start(record, slot, prompt);
  };
  const sweep = sweepWith(made.ports);
  built.sweep = sweep;
  await sweep.run();
  return { sweep, log: made.log, swaps, marked };
}

describe('a review whose agent ends at work', () => {
  it('is restarted once at re-review when its loop posted threads, on the first start\'s mark', async () => {
    const { sweep, log, swaps, marked } = await reviewing('threads');
    await sweep.agentEnded('0:0', KILLED);
    expect(log.started).toHaveLength(2);
    expect(log.started[1].prompt).toContain('args `{"pr":"12","startAt":"rereview"}`');
    // The first start made it a draft: marked again, the close would read that draft as the person's.
    expect(marked).toEqual(['was ready']);
    expect(log.started[1].prompt).toContain('the app found it ready and marked it a draft');
    // The worktree the dead agent left is kept, uncommitted fix and all.
    expect(swaps).toHaveLength(1);
    expect(log.told.at(-1)).toBe(`The review of "Ship it" restarted on pull request #12 in pane 0:0, at re-review of the threads its loop already posted, after ${KILLED}.`);
  });

  it('is restarted from the first round when no thread is posted yet', async () => {
    const { sweep, log } = await reviewing('none');
    await sweep.agentEnded('0:0', KILLED);
    expect(log.started[1].prompt).toContain('args `12`');
  });

  it('stops at the second death and tells main', async () => {
    const { sweep, log } = await reviewing('threads');
    await sweep.agentEnded('0:0', KILLED);
    await sweep.agentEnded('0:0', KILLED);
    expect(log.started).toHaveLength(2);
    expect(log.told.at(-1)).toContain('its loop had not said it finished');
  });

  it('leaves a review whose loop finished, and an agent in another pane, alone', async () => {
    const { sweep, log } = await reviewing('finished');
    await sweep.agentEnded('0:0', KILLED);
    await sweep.agentEnded('0:4', KILLED);
    expect(log.started).toHaveLength(1);
  });

  it('tells main when the restart is refused', async () => {
    const ended: (Ended | null)[] = [null, 'merged'];
    const { sweep, log } = await reviewing('none', { pullRequestEnded: async () => ended.shift() ?? null });
    await sweep.agentEnded('0:0', KILLED);
    expect(log.started).toHaveLength(1);
    expect(log.told.at(-1)).toBe(`The review of "Ship it" ended after ${KILLED}, and its restart was refused: "Ship it": pull request #12 is merged; there is nothing to review.`);
  });
});
