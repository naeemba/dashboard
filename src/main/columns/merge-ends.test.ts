import { describe, expect, it } from 'vitest';
import { newColumn, type Board } from '../../shared/board/board';
import { card, made, PANE, project as runsOf } from './column-runs-fixture';
import { mergeEnds } from './merge-ends';

const AT = '2026-11-26T12:00:00.000Z';
const boardWith = (body: string): Board => ({ columns: [newColumn('Doing', [{ ...card, pullRequest: 12, comments: [{ body, at: AT }] }])] });
const opened = boardWith('Pull request #12 opened: Fix the login race');
const merged = boardWith('Pull request #12 merged: Fix the login race');

function project(hasRun: boolean) {
  const seen = { ends: [] as [string, number][], closed: [] as string[], drainedAfter: [] as number[] };
  const { look } = mergeEnds({
    endRun: async (cardId, at) => { seen.ends.push([cardId, at]); return hasRun; },
    workerPane: () => PANE,
    closeMerged: async (pane) => { seen.closed.push(pane); },
    drain: () => { seen.drainedAfter.push(seen.closed.length); },
  });
  return { seen, look: (board: Board) => look('/work/api', board) };
}

// The merge another app on the board wrote reaches this one the same way.
describe('a merge found on the board', () => {
  it('ends the card\'s run begun before it, and leaves the pane to that', async () => {
    const { seen, look } = project(true);
    await look(opened);
    expect(seen.ends).toEqual([]);
    await look(merged);
    expect(seen.ends).toEqual([['card', Date.parse(AT)]]);
    expect(seen.closed).toEqual([]);
  });

  it('closes the worker of a card with no run, once', async () => {
    const { seen, look } = project(false);
    await look(opened);
    await look(merged);
    await look(merged);
    expect(seen.closed).toEqual([PANE]);
  });

  it('starts what waits for the card once its worker is closed, with no run on it', async () => {
    const { seen, look } = project(false);
    await look(opened);
    await look(merged);
    expect(seen.drainedAfter.at(-1)).toBe(1);
  });

  it('closes no worker for a merge that was there at launch: it can have been given more work since', async () => {
    const { seen, look } = project(false);
    await look(merged);
    expect(seen.closed).toEqual([]);
  });
});

describe('a run whose card merged', () => {
  it('is over as soon as its agent is up, when the merge came while it was starting', async () => {
    const starting: ReturnType<typeof runsOf> = runsOf({
      baseBranch: async () => {
        const at = new Date(starting.state.now).toISOString();
        const [doing, qa, ...others] = starting.state.board.columns;
        starting.state.board = { columns: [doing, { ...qa, cards: [{ ...card, pullRequest: 12, comments: [{ body: 'Pull request #12 merged: Fix the login race', at }] }] }, ...others] };
        await starting.runs.endAtMerge('card', starting.state.now);
        return { remote: 'origin', branch: 'main' };
      },
    }, [made]);
    await starting.begin();
    expect(starting.seen.released).toEqual([PANE]);
    expect(starting.runs.hasRun('card')).toBe(false);
  });

  it('goes on when it began after the merge, as one the merge itself started does', async () => {
    const { runs, begin, state, seen } = runsOf();
    const mergedAt = state.now - 1;
    await begin();
    await expect(runs.endAtMerge('card', mergedAt)).resolves.toBe(false);
    expect(runs.hasRun('card')).toBe(true);
    expect(seen.released).toEqual([]);
  });
});
