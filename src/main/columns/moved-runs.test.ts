import { describe, expect, it } from 'vitest';
import { columnNamed, moveCardById } from '../../shared/board/board';
import type { ColumnRunPorts } from './column-runs';
import { made as worktree, PANE, project, queued } from './column-runs-fixture';

// The person moves a card while its run works (board-decision-27).

type Project = ReturnType<typeof project>;

function personMoves({ state, runs }: Project, column: string): void {
  state.board = moveCardById(state.board, 'card', columnNamed(state.board, column))!;
  runs.personMoved('card');
}

async function atWork(over: Partial<ColumnRunPorts> = {}) {
  const made = project(over);
  await made.begin();
  const run = made.runs.reporting('card');
  if ('refused' in run) throw new Error(run.refused);
  return {
    ...made,
    run,
    personMoves: (column: string) => personMoves(made, column),
  };
}
const nextRun = { ...queued, returnTo: null };

describe('a run left to finish', () => {
  it('holds the card\'s next run until it is over, its question to the person included', async () => {
    const { runs, run, personMoves, stops } = await atWork();
    await runs.checkFiles('card');
    expect(runs.held(nextRun)).toBeNull();
    personMoves('Doing');
    expect(run.isLeft).toBe(true);
    expect(runs.held(nextRun)).toBe('the run of QA on the card is not over');
    runs.asked(run, 'Which login page?');
    expect(runs.held(nextRun)).toBe('the run of QA on the card is not over');
    runs.reported(run, 'pass', 'it works');
    await stops();
    await runs.checkFiles('card');
    expect(runs.held(nextRun)).toBeNull();
  });

  it('is still left after a restart', async () => {
    const before = await atWork();
    before.personMoves('Doing');
    const after = project({}, before.state.worktrees, before.kept);
    expect(after.runs.reporting('card')).toMatchObject({ column: 'QA', isLeft: true });
  });

  it('gives way to the next run once the person moves the card past its question', async () => {
    const { runs, run, personMoves } = await atWork();
    personMoves('Doing');
    runs.asked(run, 'Which login page?');
    personMoves('Review');
    await runs.checkFiles('card');
    expect(runs.held(nextRun)).toBeNull();
  });

  it('marks a card that is back in its column, unless that one waits to run on it again', async () => {
    const { runs, run, personMoves, marks, waiting } = await atWork();
    personMoves('Doing');
    personMoves('QA');
    waiting.push({ entry: queued, wait: { isForPlace: true, why: '' } });
    runs.mark(run, 'passed', 'it works');
    expect(marks()).toEqual({});
    waiting.pop();
    runs.mark(run, 'passed', 'it works');
    expect(marks()).toMatchObject({ card: { ended: 'passed' } });
  });
});

describe('a card moved while its run is starting', () => {
  it('gets no agent when it left as the start waited for its turn', async () => {
    const starting: Project = project({
      queue: async (_projectPath, run) => {
        personMoves(starting, 'Doing');
        return run();
      },
    });
    await expect(starting.begin()).resolves.toHaveProperty('refused', 'card card is not in QA any more');
    expect(starting.seen.prompts).toEqual([]);
    expect(starting.runs.hasRun('card')).toBe(false);
  });

  it('leaves the run to finish when its agent was already on its way', async () => {
    const starting: Project = project({
      attachPane: async () => {
        personMoves(starting, 'Doing');
        return { ok: true, entry: worktree, pane: PANE };
      },
    });
    await starting.begin();
    expect(starting.runs.reporting('card')).toMatchObject({ column: 'QA', isLeft: true });
    expect(starting.runs.held(nextRun)).toBe('the run of QA on the card is not over');
  });
});

describe('stopping a run', () => {
  it('closes its agent and lets the next run go on, marking nothing', async () => {
    const { runs, personMoves, seen, marks } = await atWork();
    personMoves('Doing');
    await expect(runs.stop('card', 'qa')).resolves.toEqual({ output: 'stopped the run of QA on "Fix login"' });
    expect(seen).toMatchObject({ released: [PANE], told: [] });
    expect(runs.hasRun('card')).toBe(false);
    expect(marks()).toEqual({});
  });

  it('leaves alone a run that reported, or one of another column, begun while the person was asked', async () => {
    const { runs, run, seen } = await atWork();
    await expect(runs.stop('card', 'Review')).resolves.toHaveProperty('output');
    runs.reported(run, 'pass', 'it works');
    await expect(runs.stop('card', 'QA')).resolves.toHaveProperty('output');
    expect(seen.released).toEqual([]);
    expect(runs.hasRun('card')).toBe(true);
  });

  it('says why when the agent did not close, and the run goes on', async () => {
    const { runs } = await atWork({ release: async () => ({ refused: 'its pane is busy' }) });
    await expect(runs.stop('card', 'QA')).resolves.toEqual({ refused: 'QA goes on: its pane is busy' });
    expect(runs.hasRun('card')).toBe(true);
  });
});

describe('a move by a command', () => {
  it('is held while the run is on, and free once it has its result or asks the person', async () => {
    const working = await atWork();
    expect(working.runs.holdsFromCommand('card')).toContain('the run of QA on "Fix login" is not over');
    expect(working.runs.holdsFromCommand('other')).toBeNull();
    working.runs.asked(working.run, 'Which login page?');
    expect(working.runs.holdsFromCommand('card')).toBeNull();
    const reported = await atWork();
    reported.runs.reported(reported.run, 'pass', 'it works');
    expect(reported.runs.holdsFromCommand('card')).toBeNull();
  });

  it('is told to wait for the end of a run left to finish, not for its result to move the card', async () => {
    const { runs, personMoves } = await atWork();
    expect(runs.holdsFromCommand('card')).toContain('the run\'s result does');
    personMoves('Doing');
    expect(runs.holdsFromCommand('card')).toMatch(/once .*over/);
    expect(runs.holdsFromCommand('card')).not.toContain('the run\'s result does');
  });
});
