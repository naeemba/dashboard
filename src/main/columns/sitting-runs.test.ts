import { describe, expect, it } from 'vitest';
import { columnNamed, moveCardById, newColumn, selectionOf } from '../../shared/board/board';
import { textToAgree } from '../../shared/board/column-type';
import { keptInMemory } from '../testing/kept-state';
import type { ColumnRunPorts } from './column-runs';
import { card, made as worktree, PANE, project, PROJECT } from './column-runs-fixture';
import { seenInstructions } from './seen-instructions';

// Where a card sits while its run works, and the agent and model its column names (board-decision-32).

type Project = ReturnType<typeof project>;

const columnOf = ({ state }: Project): string => state.board.columns[selectionOf(state.board, 'card')!.column].name;

// The card in a QA whose settings also say this, all of it agreed to.
function qa(settings: { working?: string; agent?: string; model?: string }, over: Partial<ColumnRunPorts> = {}, worktrees = [worktree]): Project {
  const keptSeen = keptInMemory();
  seenInstructions(keptSeen).add(PROJECT, textToAgree({ instruction: '/qa the card', ...settings }));
  const made = project({ keptSeen, ...over }, worktrees);
  made.state.board = { columns: [
    newColumn('Doing', [], { type: 'in progress', instruction: '/build' }),
    newColumn('QA', [card], { type: 'in progress', instruction: '/qa the card', pass: 'Review', ...settings }),
    newColumn('Review', []),
  ] };
  return made;
}
async function sitting(over: Partial<ColumnRunPorts> = {}) {
  const made = qa({ working: 'doing' }, over);
  await made.begin();
  const run = made.runs.reporting('card');
  if ('refused' in run) throw new Error(run.refused);
  expect(columnOf(made)).toBe('Doing');
  return { ...made, run, column: () => columnOf(made) };
}

describe('a card that sits elsewhere while its run works', () => {
  it('shows that run there, and runs nothing else there meanwhile', async () => {
    const { runs, run, underWay, seen, marks } = await sitting();
    expect(seen.prompts).toHaveLength(1);
    expect(underWay()).toMatchObject({ column: 'QA', stage: 'working' });
    expect(runs.underWay(PROJECT, 'card', 'Doing')).toBe('QA runs on this card already');
    runs.asked(run, 'Which login page?');
    expect(runs.underWay(PROJECT, 'card', 'Doing')).toContain('QA waits for your answer');
    expect(marks()).toMatchObject({ card: { column: 'QA', ended: 'question' } });
  });

  it('goes back when the run ends without moving it, marked there', async () => {
    const ended = await sitting();
    ended.runs.mark(ended.run, 'passed', 'it works');
    expect(ended.column()).toBe('QA');
    expect(ended.marks()).toMatchObject({ card: { column: 'QA', ended: 'passed' } });
    const twice = await sitting();
    twice.runs.failedTwice(twice.run, 'the button is dead', 'the page is blank');
    expect(twice.column()).toBe('QA');
    expect(twice.marks()).toMatchObject({ card: { ended: 'failed twice' } });
  });

  it('goes back when the agent is gone, over a restart too', async () => {
    const before = await sitting();
    const after = project({}, before.state.worktrees, before.kept);
    after.state.board = before.state.board;
    after.runs.look();
    expect(columnOf(after)).toBe('QA');
    expect(after.marks()).toMatchObject({ card: { ended: 'no result' } });
    expect(after.seen.told).toEqual([expect.stringContaining('The card stays in QA')]);
  });

  it('stays where it sits when it cannot be put back, its run over and main told where it is and why', async () => {
    const made: Project = qa({ working: 'Doing' }, {
      sit: async (_projectPath, id, _from, to) => {
        if (to !== 'Doing') return 'some board files do not parse';
        made.state.board = moveCardById(made.state.board, id, columnNamed(made.state.board, to))!;
        return null;
      },
    });
    await made.begin();
    made.agents.clear();
    made.runs.look();
    await made.settled();
    expect(columnOf(made)).toBe('Doing');
    expect(made.runs.hasRun('card')).toBe(false);
    expect(made.seen.told).toEqual([
      expect.stringMatching(/ended without a result(?!.*stays in QA)/),
      expect.stringMatching(/"Fix login" is over, but the card is still in Doing.*back in QA: some board files do not parse/),
    ]);
  });

  it('stays where it sits at its merge: the pull request says where it goes', async () => {
    const { runs, state, seen, column, marks } = await sitting();
    await expect(runs.endAtMerge('card', state.now)).resolves.toBe(true);
    expect(column()).toBe('Doing');
    expect(runs.hasRun('card')).toBe(false);
    expect(seen.released).toEqual([PANE]);
    expect(marks()).toEqual({});
  });

  it('does not sit there when its pull request merged as the agent came up', async () => {
    const merging: Project = qa({ working: 'Doing' }, {
      attachPane: async () => {
        const [doing, own, ...others] = merging.state.board.columns;
        const comments = [{ body: 'Pull request #12 merged: Fix the login race', at: new Date(merging.state.now).toISOString() }];
        merging.state.board = { columns: [doing, { ...own, cards: [{ ...card, pullRequest: 12, comments }] }, ...others] };
        return { ok: true, entry: worktree, pane: PANE };
      },
    });
    await merging.begin();
    expect(columnOf(merging)).toBe('QA');
    expect(merging.runs.hasRun('card')).toBe(false);
  });

  it('has its agent told the column it goes back to on a result with no column', async () => {
    const { seen } = await sitting();
    expect(seen.prompts[0]).toContain('Pass moves the card to Review; fail leaves the card in QA, for the person.');
  });

  it('stays where the person moved it', async () => {
    const { runs, run, state, column } = await sitting();
    for (const to of ['Review', 'Doing']) {
      state.board = moveCardById(state.board, 'card', columnNamed(state.board, to))!;
      runs.personMoved('card');
    }
    expect(runs.underWay(PROJECT, 'card', 'Doing')).toBeNull();
    runs.mark(run, 'passed', 'it works');
    expect(column()).toBe('Doing');
  });

  it('stays in its own column when no agent came up, or the person moved it on as one did', async () => {
    const failed = qa({ working: 'Doing' }, { attachPane: async () => ({ ok: false, message: 'no pane is free' }) });
    await failed.begin();
    expect(columnOf(failed)).toBe('QA');
    expect(failed.marks()).toMatchObject({ card: { ended: 'not started' } });
    const moved: Project = qa({ working: 'Doing' }, {
      attachPane: async () => {
        moved.state.board = moveCardById(moved.state.board, 'card', columnNamed(moved.state.board, 'Review'))!;
        return { ok: true, entry: worktree, pane: PANE };
      },
    });
    await moved.begin();
    expect(columnOf(moved)).toBe('Review');
  });
});

describe('the agent and model a column names', () => {
  // The rules leave workers to the Claude screen, and any other agent is the runner's.
  const named: Partial<ColumnRunPorts> = { workerAgent: (_projectPath, agent) => (agent === undefined || agent === 'claude' ? null : agent) };

  it('run it: another agent in the sandbox, and Claude on its screen with the model', async () => {
    const other = qa({ agent: 'opencode', model: 'big/one' }, named);
    await other.begin();
    expect(other.seen).toMatchObject({ picks: [{ agent: 'opencode', model: 'big/one' }], models: [] });
    const claude = qa({ agent: 'claude', model: 'opus' }, named);
    await claude.begin();
    expect(claude.seen).toMatchObject({ picks: [], models: ['opus'] });
  });

  it('are the project\'s own with none named', async () => {
    const claude = qa({}, named);
    await claude.begin();
    expect(claude.seen).toMatchObject({ picks: [], models: [null] });
    const ruled = qa({}, { workerAgent: () => 'opencode' });
    await ruled.begin();
    expect(ruled.seen.picks).toEqual([undefined]);
  });

  it('go with Claude into the sandbox on a branch an agent there worked on', async () => {
    const made = qa({ agent: 'claude', model: 'opus' }, named, [{ ...worktree, sandboxed: true }]);
    await made.begin();
    expect(made.seen).toMatchObject({ picks: [{ agent: 'claude', model: 'opus' }], models: [] });
  });

  it('are on the card with the reason when that agent cannot start', async () => {
    const asked: unknown[] = [];
    const made = qa({ agent: 'opencode', model: 'big/one' }, { ...named, sandboxRefusal: async (_projectPath, pick) => { asked.push(pick); return { refused: 'OpenCode has no model big/one' }; } });
    await expect(made.begin()).resolves.toEqual({ refused: 'OpenCode has no model big/one' });
    expect(asked).toEqual([{ agent: 'opencode', model: 'big/one' }]);
    expect(made.marks()).toMatchObject({ card: { ended: 'not started', reason: 'OpenCode has no model big/one' } });
  });

  it('start on a branch no sandboxed agent worked on though the rules switch the sandbox off', async () => {
    const made = qa({ agent: 'opencode' }, { ...named, sandboxRefusal: async () => 'its sandbox is switched off' });
    await expect(made.begin()).resolves.toHaveProperty('output');
  });

  it('are read by the person before the first run, as the instruction is', async () => {
    const made = qa({}, named);
    made.state.board.columns[1].agent = 'opencode';
    await expect(made.begin()).resolves.toMatchObject({ refused: expect.stringContaining('you have not read the new one') });
    expect(made.runs.unreadHold(PROJECT, 'card', { title: 'Fix login', column: 'QA' })).not.toBeNull();
    made.runs.agreed(PROJECT, made.runs.textToAgreeOf(PROJECT, 'QA')!);
    await expect(made.begin()).resolves.toHaveProperty('output');
  });
});
