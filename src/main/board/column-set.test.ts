import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { columnNamed, newColumn, type Board, type Column } from '../../shared/board/board';
import { formerBoard } from '../../shared/board/test-board';
import { project, queued } from '../columns/column-runs-fixture';
import { temporaryFolder } from '../testing/temporary-folder';
import { runBoardCommand } from './board-cli';
import { runBoardProgram } from './board-program';
import { USAGE } from './board-usage';
import { COLUMN_FLAGS, columnSetRefusal } from './column-set';
import { readBoard, writeBoard } from './board-store';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

const withQa = (): Board => ({ columns: [...formerBoard().columns, newColumn('QA', [], { type: 'in progress', instruction: '/qa', pass: 'Done' })] });
const run = (board: Board, ...words: string[]) => runBoardCommand(board, ['column', 'set', ...words], () => 'id');

function after(board: Board, ...words: string[]): Board {
  const result = run(board, ...words);
  if (!result.ok) throw new Error(result.message);
  return result.board ?? board;
}

const columnOf = (board: Board, name: string): Column => board.columns[columnNamed(board, name)];
const names = (board: Board): string[] => board.columns.map((column) => column.name);

describe('board column set', () => {
  it('adds a column the board does not have, last, with its instruction and where its cards go', () => {
    const board = after(withQa(), 'code-review', '--instruction', '/review-pull-request', '--pass', 'QA', '--fail', 'Doing');
    expect(names(board)).toEqual([...names(withQa()), 'code-review']);
    expect(columnOf(board, 'code-review')).toMatchObject({ instruction: '/review-pull-request', pass: 'QA', fail: 'Doing' });
  });

  it('sets every field the form has', () => {
    const board = after(withQa(), 'QA', '--name', 'Testing', '--after', 'Todo', '--type', 'not started', '--instruction', '/test',
      '--agent', 'claude', '--model', 'opus', '--working', 'Doing', '--pass', 'Review', '--fail', 'Backlog',
      '--pull-request-opened', 'on', '--pull-request-merged', 'on', '--pull-request-closed', 'on');
    expect(names(board).slice(0, 3)).toEqual(['Backlog', 'Todo', 'Testing']);
    expect(names(board)).not.toContain('QA');
    expect(columnOf(board, 'Testing')).toMatchObject({
      type: 'not started', instruction: '/test', agent: 'claude', model: 'opus', working: 'Doing', pass: 'Review', fail: 'Backlog',
      pullRequestOpened: true, pullRequestMerged: true, pullRequestClosed: true,
    });
  });

  it('leaves the fields not named as they were, and clears one given empty', () => {
    const column = columnOf(after(withQa(), 'QA', '--fail', 'Doing', '--pass', ''), 'QA');
    expect(column).toMatchObject({ type: 'in progress', instruction: '/qa', fail: 'Doing' });
    expect(column.pass).toBeUndefined();
  });

  it.each([
    ['added', ['code-reveiw', '--instruction', '/qa']],
    ['changed', ['QA', '--instruction', '/test']],
    ['already so', ['QA', '--instruction', '/qa']],
    ['already so', ['QA']],
  ])('says that the column was %s', (outcome, words) => {
    expect(run(withQa(), ...words)).toMatchObject({ ok: true, output: expect.stringContaining(`${words[0]}  ·  ${outcome}  ·  {`) });
  });

  // The lines under the column's own.
  const notesOf = (board: Board, ...words: string[]): string[] => {
    const result = run(board, ...words);
    return result.ok ? result.output.split('\n').slice(1) : [];
  };

  it('says what a change ends or begins, as the form does', () => {
    expect(notesOf(withQa(), 'Ship', '--name', 'Build')).toEqual(['The name Ship did this, and it ends: a card moved here starts a worker.']);
    expect(notesOf(withQa(), 'QA', '--agent', 'opencode')).toEqual(['OpenCode starts nothing until a model is chosen.']);
    expect(notesOf(withQa(), 'QA', '--agent', 'opencode', '--model', 'big/one', '--pass', 'Review')).toEqual([]);
    const working = after(withQa(), 'QA', '--working', 'Doing');
    expect(notesOf(working, 'Doing', '--type', 'finished')).toEqual([expect.stringContaining('columns.QA.working names "Doing", which is finished')]);
    expect(notesOf(after(working, 'Doing', '--type', 'finished'), 'Todo', '--instruction', '/plan')).toEqual([]);
    expect(notesOf(after(working, 'Doing', '--type', 'finished'), 'QA', '--instruction', '/test')).toEqual([expect.stringContaining('columns.QA.working names "Doing"')]);
  });

  it('says when pull requests stop or start going by the names, and which column lost a setting', () => {
    const board = after(withQa(), 'QA', '--pull-request-opened', 'on');
    expect(notesOf(withQa(), 'QA', '--pull-request-opened', 'on')).toEqual([expect.stringContaining('no longer go by the names Review, Done and Doing')]);
    expect(notesOf(board, 'QA', '--pull-request-merged', 'on')).toEqual([]);
    expect(notesOf(board, 'Review', '--pull-request-opened', 'on')).toEqual(['QA no longer has pullRequestOpened: only one column can.']);
    expect(notesOf(board, 'QA', '--pull-request-opened', 'off')).toEqual([expect.stringContaining('so pull requests go by the names Review, Done and Doing')]);
    expect(notesOf(board, 'QA', '--name', 'Testing')).toEqual([]);
  });

  it.each([
    ['a name another column has', ['QA', '--name', 'doing'], 'There is a column named Doing already'],
    ['a type there is not', ['QA', '--type', 'paused'], '--type cannot be "paused"'],
    ['a column the board does not have', ['QA', '--pass', 'Nowhere'], '--pass cannot be "Nowhere"'],
    ['a place beside a column the board does not have', ['QA', '--after', 'Nowhere'], '--after cannot be "Nowhere"'],
    ['a place beside itself', ['QA', '--after', 'QA'], '--after cannot be "QA"'],
    ['a place beside the name it is given', ['QA', '--name', 'Testing', '--after', 'Testing'], '--after cannot be "Testing"'],
    ['a new column\'s place beside itself', ['new', '--after', 'new'], '--after cannot be "new"'],
    ['a finished column to work in', ['QA', '--working', 'Done'], '--working cannot be "Done"'],
    ['an agent there is not', ['QA', '--agent', 'nobody'], '--agent cannot be "nobody"'],
    ['a model with no agent', ['QA', '--model', 'opus'], 'Choose the agent first'],
  ])('refuses %s, as the form does', (_what, words, message) => {
    expect(run(withQa(), ...words)).toEqual({ ok: false, message: expect.stringContaining(message) });
  });

  it.each([
    ['to rename a column the board does not have', ['reveiw', '--name', 'Checks'], 'no column called reveiw to rename'],
    ['a name of two words without its quotes', ['code', 'review', '--instruction', '/qa'], 'usage: board column set "<column>"'],
  ])('refuses %s, and adds no column', (_what, words, message) => {
    expect(run(withQa(), ...words)).toEqual({ ok: false, message: expect.stringContaining(message) });
  });

  // The usage line is held against the board_column_set tool by mcp-tools.test.ts.
  it('takes exactly the flags its usage line names', () => {
    const line = USAGE.split('\n').find((each) => each.startsWith('  board column set ')) ?? '';
    expect([...line.matchAll(/--([a-z-]+)/g)].map((match) => match[1])).toEqual(COLUMN_FLAGS);
  });

  it.each([
    ['refuses a worker in the sandbox, which has no pane', undefined, 'worker', true],
    ['refuses a worker\'s pane', '0:1', 'main', true],
    ['lets main\'s pane through', '0:0', 'main', false],
    ['lets a terminal outside the app through', undefined, 'main', false],
  ])('%s', (_what, pane, role, isRefused) => {
    expect(columnSetRefusal(pane, role) !== null).toBe(isRefused);
  });

  it('sets up a column of the project --project names', async () => {
    const home = temporaryFolder('column-set-home-');
    const [here, other] = [temporaryFolder('column-set-here-'), temporaryFolder('column-set-other-')];
    for (const name of ['HOME', 'USERPROFILE']) vi.stubEnv(name, home);
    vi.stubEnv('DASHBOARD_PANE', '0:0');
    vi.stubEnv('DASHBOARD_GUIDE_READER', undefined);
    mkdirSync(join(home, '.dashboard'));
    writeFileSync(join(home, '.dashboard', 'projects.yaml'), `- name: other\n  path: ${other}\n`);
    for (const folder of [here, other]) writeBoard(folder, withQa());
    vi.spyOn(process, 'cwd').mockReturnValue(here);
    vi.spyOn(process.stdout, 'write').mockReturnValue(true);
    vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    expect(await runBoardProgram(['column', 'set', 'QA', '--instruction', '/test', '--project', 'other'])).toBe(0);
    expect(columnOf(readBoard(other, false).board, 'QA').instruction).toBe('/test');
    expect(columnOf(readBoard(here, false).board, 'QA').instruction).toBe('/qa');
  });

  it('sets an instruction that still waits for the person to read it before its first run', () => {
    const { runs, state, marks } = project();
    expect(runs.held(queued)).toBeNull();
    state.board = after(state.board, 'QA', '--instruction', '/test');
    expect(runs.held(queued)).toContain('nobody at this computer has read the instruction of QA');
    expect(marks()).toMatchObject({ card: { column: 'QA', ended: 'instruction to read' } });
  });
});
