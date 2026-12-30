import { describe, expect, it } from 'vitest';
import { selectionOf } from '../../shared/board/board';
import { withColumnRenamed } from '../../shared/board/column-changes';
import { project, PROJECT } from './column-runs-fixture';

// A column gets another name while its run is on (board-decision-34).

type Project = ReturnType<typeof project>;

function rename({ state, runs }: Project, from: string, to: string): void {
  state.board = withColumnRenamed(state.board, from, to);
  runs.renamed(PROJECT, { from, to }, state.board);
}

describe('a run whose column is renamed', () => {
  it('goes on under the new name, its question and its end marked there', async () => {
    const made = project();
    await made.begin();
    rename(made, 'QA', 'Test');
    expect(made.underWay()).toMatchObject({ column: 'Test', stage: 'working' });
    const run = made.runs.reporting('card');
    if ('refused' in run) throw new Error(run.refused);
    made.runs.asked(run, 'Which login page?');
    expect(made.marks()).toMatchObject({ card: { column: 'Test', ended: 'question' } });
    made.runs.mark(run, 'passed', 'it works');
    rename(made, 'Test', 'Check');
    const after = project({}, made.state.worktrees, made.kept);
    after.state.board = made.state.board;
    expect(after.marks()).toMatchObject({ card: { column: 'Check', ended: 'passed' } });
  });

  it('gets its agent when it was renamed as the start waited for its turn', async () => {
    const starting: Project = project({
      queue: async (_projectPath, start) => {
        rename(starting, 'QA', 'Test');
        return start();
      },
    });
    await expect(starting.begin()).resolves.toHaveProperty('output');
    expect(starting.seen.prompts).toHaveLength(1);
    expect(starting.runs.reporting('card')).toMatchObject({ column: 'Test' });
    expect(starting.runs.reporting('card')).not.toHaveProperty('isLeft', true);
  });

  it('puts its card back in the renamed column from the renamed one it sat in', async () => {
    const made = project();
    await made.begin();
    const run = made.runs.reporting('card');
    if ('refused' in run) throw new Error(run.refused);
    run.sitsIn = 'Doing';
    made.state.board = { columns: made.state.board.columns.map((column, at, all) => ({ ...column, cards: at === 0 ? all[1].cards : [] })) };
    rename(made, 'QA', 'Test');
    rename(made, 'Doing', 'Building');
    expect(run.sitsIn).toBe('Building');
    made.runs.mark(run, 'passed', 'it works');
    expect(made.state.board.columns[selectionOf(made.state.board, 'card')!.column].name).toBe('Test');
  });
});
