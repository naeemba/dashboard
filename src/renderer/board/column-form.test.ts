import { describe, expect, it } from 'vitest';
import { newColumn, ownProblem, textToAgreeOf, unlistedColumn, type Board } from '../../shared/board/board';
import { board as cardsIn } from '../../shared/board/test-board';
import type { WelcomeAgent } from '../../shared/welcome/welcome';
import { draftOf, formRefusal, isChanged, modelRefusal, newColumnDraft, NO_NAME, withDraft, withField, type ColumnDraft } from '../../shared/board/column-draft';
import { agentRows, deleteRefusal, formGroups, modelRows, modelsNote, placeRows, readBySaving, targetRows, type FormRow } from './column-form';

const boardOf = (settings: Record<string, unknown>): Board => ({ columns: Object.entries(settings).map(([name, each]) => newColumn(name, [], each)) });
const board = boardOf({
  Todo: { type: 'not started' }, Doing: { type: 'in progress' }, QA: { type: 'in progress', instruction: '/qa', agent: 'claude', model: 'opus' },
  Review: { type: 'in progress', pullRequestOpened: true }, Done: { type: 'finished' },
});
const agent = (id: string, more: Partial<WelcomeAgent>): WelcomeAgent => ({
  id, name: id, state: 'ready', isSignedIn: true, isUntried: false, reason: null, signIn: '', signInNote: null, install: '', installNote: null, needsModel: false, models: [], ...more,
});
const qa = draftOf(board, 2);
// QA's form with these settings alone.
const draftWith = (settings: Partial<ColumnDraft>): ColumnDraft => ({ name: 'QA', after: 'Doing', type: 'in progress', ...settings });
const names = (rows: { name: string }[]) => rows.map(({ name }) => name);
// The settings of each column once the form is saved.
function saved(on: Board, name: string | null, opened: ColumnDraft, draft: ColumnDraft): Record<string, unknown> {
  const next = withDraft(on, name, opened, draft);
  if ('refused' in next) throw new Error(next.refused);
  return Object.fromEntries(next.columns.map((column) => [column.name, column.settings]));
}

describe('withDraft', () => {
  it('writes every field of the form, and a type alone is enough', () => {
    const everything: Partial<ColumnDraft> = {
      type: 'not started', instruction: 'Test it', agent: 'opencode', model: 'big/one', working: 'Doing', pass: 'Review', fail: 'Todo',
      pullRequestOpened: true, pullRequestMerged: true, pullRequestClosed: true,
    };
    expect(saved(board, 'QA', qa, draftWith(everything)).QA).toEqual(everything);
    expect(saved(board, 'QA', qa, draftWith({ type: 'finished' })).QA).toEqual({ type: 'finished' });
  });

  it('keeps what was written to the column while the form was open', () => {
    const now = boardOf({ Doing: { type: 'in progress' }, QA: { type: 'in progress', instruction: '/qa hard', agent: 'claude', model: 'opus', fail: 'Doing' } });
    expect(saved(now, 'QA', qa, withField(qa, 'type', 'not started')).QA).toEqual({ type: 'not started', instruction: '/qa hard', agent: 'claude', model: 'opus', fail: 'Doing' });
  });

  it('saves an agent and its model together, never the new model on another agent', () => {
    const now = boardOf({ QA: { type: 'in progress', agent: 'opencode', model: 'big/one' } });
    expect(saved(now, 'QA', qa, withField(qa, 'model', 'haiku')).QA).toEqual({ type: 'in progress', agent: 'claude', model: 'haiku' });
  });

  it('takes a pull request setting from the column that has it', () => {
    const next = withDraft(board, 'QA', qa, withField(qa, 'pullRequestOpened', true)) as Board;
    expect(next.columns[3].settings).toEqual({ type: 'in progress' });
    expect(next.columns.map((_column, index) => ownProblem(next, index))).toEqual([null, null, null, null, null]);
  });

  it('mends a value it could not read, and keeps a field it does not know', () => {
    const broken = boardOf({ Done: { type: 'finishd', colour: 'red', pullRequestMerged: 'yes' } });
    const opened = draftOf(broken, 0);
    expect(saved(broken, 'Done', opened, opened).Done).toEqual({ type: 'finished', colour: 'red' });
  });

  it('is the same board when nothing changed, with nothing saved about the column too', () => {
    expect(withDraft(board, 'QA', qa, qa)).toBe(board);
    const bare: Board = { columns: [newColumn('Done', [])] };
    expect(withDraft(bare, 'Done', draftOf(bare, 0), draftOf(bare, 0))).toBe(bare);
  });

  it('refuses a column that has gone, and a board whose file cannot be read', () => {
    expect(withDraft(boardOf({ Done: { type: 'finished' } }), 'QA', qa, qa)).toHaveProperty('refused');
    expect(withDraft({ ...board, problem: 'columns.json cannot be read' }, 'QA', qa, qa)).toEqual({ refused: 'columns.json cannot be read' });
  });
});

describe('a column\'s name and place', () => {
  const change = (more: Partial<ColumnDraft>) => withDraft(board, 'QA', qa, { ...qa, ...more });

  it('saves another name, another place and a setting at once', () => {
    const next = saved(board, 'QA', qa, { ...qa, name: 'Test', after: '', pass: 'Done' });
    expect(Object.keys(next)).toEqual(['Test', 'Todo', 'Doing', 'Review', 'Done']);
    expect(next.Test).toEqual({ type: 'in progress', instruction: '/qa', agent: 'claude', model: 'opus', pass: 'Done' });
  });

  it('adds a new column beside the selected one, or beside the last of the board\'s own', () => {
    const opened = newColumnDraft(board, 1);
    const next = saved(board, null, opened, withField(opened, 'name', ' Ideas '));
    expect(Object.keys(next)).toEqual(['Todo', 'Doing', 'Ideas', 'QA', 'Review', 'Done']);
    expect(next.Ideas).toEqual({ type: 'in progress' });
    expect(newColumnDraft({ columns: [...board.columns, unlistedColumn('Old', [])] }, 5).after).toBe('Done');
  });

  it('refuses no name, or the name of another column in any case, but not its own', () => {
    expect(change({ name: '' })).toEqual({ refused: NO_NAME });
    expect(change({ name: 'done' })).toEqual({ refused: 'There is a column named Done already' });
    expect(change({ name: 'qa' })).not.toHaveProperty('refused');
  });

  it('refuses a place that has gone only when it was asked for', () => {
    expect(change({ after: 'Ideas' })).toHaveProperty('refused', expect.stringContaining('Ideas is not on the board any more'));
    const without: Board = { columns: board.columns.filter(({ name }) => name !== 'Doing') };
    expect(Object.keys(saved(without, 'QA', qa, withField(qa, 'type', 'finished')))).toEqual(['Todo', 'QA', 'Review', 'Done']);
  });

  it('offers the first place and one after each other column', () => {
    expect(names(placeRows(board, 'QA', 'Doing', ''))).toEqual(['first', 'after Todo', '● after Doing', 'after Review', 'after Done']);
  });
});

describe('deleteRefusal', () => {
  const idle = { isRunning: false, isShipping: false };

  it('refuses a column with cards, one with a run or a ship that is not over, and the last one', () => {
    const full = cardsIn(['a', 'b'], ['c'], []);
    expect(deleteRefusal(full, 'Column 0', idle)).toContain('Column 0 has 2 cards');
    expect(deleteRefusal(full, 'Column 1', idle)).toContain('Column 1 has a card');
    expect(deleteRefusal(full, 'Column 2', { ...idle, isRunning: true })).toContain('A run of Column 2 is not over');
    expect(deleteRefusal(full, 'Column 2', { ...idle, isShipping: true })).toContain('A ship from Column 2 is not back yet');
    expect(deleteRefusal(full, 'Column 2', idle)).toBeNull();
    expect(deleteRefusal({ columns: [newColumn('Todo', []), unlistedColumn('Old', [])] }, 'Todo', idle)).toBe('A board needs at least one column');
  });
});

describe('formRefusal', () => {
  it('opens on a project\'s own columns alone', () => {
    const shown: Board = { columns: [...board.columns, unlistedColumn('Old', [])] };
    expect(formRefusal(shown, 0, true)).toBeNull();
    expect(formRefusal(shown, 5, true)).toContain('Old is not a column of this board');
    expect(formRefusal(shown, 0, false)).toContain('project\'s own board');
  });
});

describe('withField', () => {
  it('keeps the first place, which is empty, and reads empty as none elsewhere', () => {
    expect(withField(qa, 'after', '').after).toBe('');
    expect(withField(qa, 'fail', '').fail).toBeUndefined();
  });

  it('takes an empty text as none, and lets a model go with its agent', () => {
    expect(isChanged(qa, withField(qa, 'instruction', '/qa'))).toBe(false);
    expect(withField(qa, 'instruction', '  ').instruction).toBeUndefined();
    expect(withField(qa, 'agent', 'opencode')).toMatchObject({ agent: 'opencode', model: undefined });
    expect(withField(qa, 'agent', 'claude').model).toBe('opus');
  });

  it('keeps a text as the column reads it, without the space around it', () => {
    expect(withField(qa, 'instruction', ' Test it\n').instruction).toBe('Test it');
  });
});

describe('readBySaving', () => {
  it('counts a text written in the form as read, with the agent and model shown beside it', () => {
    expect(readBySaving(qa, withField(qa, 'instruction', 'Test it'))).toEqual({ instruction: expect.stringMatching(/^Test it\n\nRun by the agent claude, on its model opus/) });
  });

  it('counts as read the very text the saved column asks for, when a new line was left at its end', () => {
    const draft = withField(qa, 'instruction', 'Test it\n');
    const next = withDraft(board, 'QA', qa, draft) as Board;
    expect(readBySaving(qa, draft)?.instruction).toBe(textToAgreeOf(next, 'QA'));
  });

  it('counts another agent for a text only when that text was read before', () => {
    expect(readBySaving(qa, withField(qa, 'agent', undefined))).toEqual({ instruction: '/qa', changedFrom: expect.stringContaining('claude') });
  });

  it('counts nothing for a text that was only opened in the box, which rewrites its line endings', () => {
    const unread = draftWith({ instruction: 'Test it\r\nand push' });
    const left = withField(unread, 'instruction', 'Test it\nand push\n');
    expect(isChanged(unread, left)).toBe(false);
    expect(readBySaving(unread, left)).toBeNull();
  });

  it('counts nothing when neither was changed, or the text holds what the box does not show', () => {
    expect(readBySaving(qa, withField(qa, 'pass', 'Done'))).toBeNull();
    expect(readBySaving(qa, withField(qa, 'instruction', undefined))).toBeNull();
    expect(readBySaving(qa, withField(qa, 'instruction', 'Test\u200B it'))).toBeNull();
  });
});

describe('formGroups', () => {
  const drawn = (on: Board, draft: ColumnDraft, agents: WelcomeAgent[] = []) => Object.fromEntries(formGroups(on, 'QA', qa, draft, agents).flatMap(({ rows }) => rows).map(({ field, drawing }) => [field, drawing])) as Record<FormRow['field'], unknown>;

  it('has a row for every field, an empty one in words', () => {
    expect(drawn(board, draftWith({}))).toMatchObject({
      name: { text: 'QA' }, after: { text: 'after Doing' }, delete: { control: 'delete' },
      type: { text: 'in progress' }, instruction: { text: 'none', isUnset: true }, agent: { isUnset: true }, model: { isUnset: true },
      working: { text: 'stays here' }, pass: { text: 'stays here' }, fail: { text: 'stays here' },
      pullRequestOpened: { isOn: false }, pullRequestMerged: { isOn: false }, pullRequestClosed: { isOn: false },
    });
  });

  it('says which column has a pull request setting now, and that saving takes it', () => {
    expect(drawn(board, qa).pullRequestOpened).toMatchObject({ about: expect.stringContaining('On for Review now') });
    expect(drawn(board, withField(qa, 'pullRequestOpened', true)).pullRequestOpened).toMatchObject({ about: 'Saving takes this from Review.' });
  });

  it('says that an agent which needs a model starts nothing without one', () => {
    const agents = [agent('opencode', { name: 'OpenCode', needsModel: true })];
    const about = 'OpenCode starts nothing until a model is chosen.';
    expect(drawn(board, draftWith({ agent: 'opencode' }), agents).model).toMatchObject({ about, text: 'none', isUnset: true });
    expect(drawn(board, draftWith({ agent: 'opencode', model: 'big/one' }), agents).model).not.toHaveProperty('about');
  });

  it('says that pull requests go by the columns\' names only while no column has a setting', () => {
    const notes = (on: Board) => formGroups(on, 'QA', qa, qa, []).flatMap(({ note }) => note ?? []);
    expect(notes(board)).toEqual([]);
    expect(notes(boardOf({ QA: { type: 'in progress' } }))).toHaveLength(1);
  });

  it('has nothing to delete, and no name yet, for a new column', () => {
    const opened = newColumnDraft(board, 0);
    const rows = formGroups(board, null, opened, opened, []).flatMap((group) => group.rows);
    expect(rows[0]).toMatchObject({ field: 'name', drawing: { text: 'none yet', isUnset: true } });
    expect(rows.map(({ field }) => field)).not.toContain('delete');
  });
});

describe('the lists', () => {
  const agents = [agent('claude', { name: 'Claude Code', models: [{ id: 'opus', goesTo: 'Anthropic' }] }), agent('opencode', { name: 'OpenCode', state: 'missing' })];

  it('offers the other columns, and no finished one to sit in', () => {
    expect(names(targetRows(board, 'QA', 'pass', 'Done', ''))).toEqual(['stays here', 'Todo', 'Doing', 'Review', '● Done']);
    // A target written by hand is that column whatever its case.
    expect(names(targetRows(board, 'QA', 'pass', 'done', ''))).toContain('● Done');
    expect(names(targetRows(board, 'QA', 'working', undefined, ''))).toEqual(['● stays here', 'Todo', 'Doing', 'Review']);
  });

  it('offers every agent, saying which is not installed here', () => {
    expect(agentRows(agents, 'claude', '').map(({ name, detail }) => [name, detail])).toEqual([
      ['your workers\' agent', ''], ['● claude', 'Claude Code'], ['opencode', 'OpenCode. Not installed here'],
    ]);
  });

  it('keeps the agent on now in the list, not known here once the agents have come', () => {
    expect(agentRows(agents, 'gone', '').at(-1)).toMatchObject({ name: '● gone', detail: 'Not known here' });
    expect(agentRows([], 'gone', '').at(-1)).toMatchObject({ name: '● gone', detail: '' });
  });

  it('says why an agent has no models to list', () => {
    const signedOut = agent('codex', { state: 'signed-out', signIn: 'codex login' });
    expect(modelsNote([...agents, signedOut], 'codex')).toBe('Not signed in. Run codex login in a terminal');
    expect(modelsNote(agents, 'gone')).toBe('Not known here');
    expect(modelsNote(agents, 'claude')).toBe('');
  });

  it('offers no row for none to an agent that needs a model', () => {
    const needing = [agent('opencode', { needsModel: true, models: [{ id: 'big/one', goesTo: '' }] })];
    expect(names(modelRows(needing, 'opencode', undefined, ''))).toEqual(['big/one']);
  });

  it('lets a model without an agent be taken away, never chosen', () => {
    expect(modelRefusal(draftWith({}))).toContain('Choose the agent first');
    expect(modelRefusal(draftWith({ model: 'opus' }))).toBeNull();
    expect(names(modelRows(agents, undefined, 'opus', ''))).toEqual(['the agent\'s own', '● opus']);
    expect(modelRows(agents, undefined, 'opus', 'haiku')).toEqual([]);
  });

  it('offers the agent\'s models, the one on now and the one typed', () => {
    expect(names(modelRows(agents, 'claude', 'old', ''))).toEqual(['the agent\'s own', '● old', 'opus']);
    expect(modelRows(agents, 'claude', undefined, 'haiku').at(-1)).toMatchObject({ choice: 'haiku', name: 'Use "haiku"' });
    expect(names(modelRows(agents, 'claude', undefined, 'opus'))).toEqual(['opus']);
  });
});
