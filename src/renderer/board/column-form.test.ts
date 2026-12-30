import { describe, expect, it } from 'vitest';
import { newColumn, ownProblem, textToAgreeOf, unlistedColumn, type Board } from '../../shared/board/board';
import type { WelcomeAgent } from '../../shared/welcome/welcome';
import {
  agentRows, draftOf, formGroups, formRefusal, isChanged, modelRefusal, modelRows, modelsNote, readBySaving, targetRows, withDraft, withField, type ColumnDraft, type FormField,
} from './column-form';

const boardOf = (settings: Record<string, unknown>): Board => ({ columns: Object.entries(settings).map(([name, each]) => newColumn(name, [], each)) });
const board = boardOf({
  Todo: { type: 'not started' }, Doing: { type: 'in progress' }, QA: { type: 'in progress', instruction: '/qa', agent: 'claude', model: 'opus' },
  Review: { type: 'in progress', pullRequestOpened: true }, Done: { type: 'finished' },
});
const agent = (id: string, more: Partial<WelcomeAgent>): WelcomeAgent => ({
  id, name: id, state: 'ready', isSignedIn: true, isUntried: false, reason: null, signIn: '', signInNote: null, install: '', installNote: null, needsModel: false, models: [], ...more,
});
const qa = draftOf(board.columns[2]);
// The settings of each column once the form is saved.
function saved(on: Board, name: string, opened: ColumnDraft, draft: ColumnDraft): Record<string, unknown> {
  const next = withDraft(on, name, opened, draft);
  if ('refused' in next) throw new Error(next.refused);
  return Object.fromEntries(next.columns.map((column) => [column.name, column.settings]));
}

describe('withDraft', () => {
  it('writes every field of the form, and a type alone is enough', () => {
    const everything: ColumnDraft = {
      type: 'not started', instruction: 'Test it', agent: 'opencode', model: 'big/one', working: 'Doing', pass: 'Review', fail: 'Todo',
      pullRequestOpened: true, pullRequestMerged: true, pullRequestClosed: true,
    };
    expect(saved(board, 'QA', qa, everything).QA).toEqual(everything);
    expect(saved(board, 'QA', qa, { type: 'finished' }).QA).toEqual({ type: 'finished' });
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
    const opened = draftOf(broken.columns[0]);
    expect(saved(broken, 'Done', opened, opened).Done).toEqual({ type: 'finished', colour: 'red' });
  });

  it('is the same board when nothing changed, with nothing saved about the column too', () => {
    expect(withDraft(board, 'QA', qa, qa)).toBe(board);
    const bare: Board = { columns: [newColumn('Done', [])] };
    expect(withDraft(bare, 'Done', { type: 'finished' }, { type: 'finished' })).toBe(bare);
  });

  it('refuses a column that has gone, and a board whose file cannot be read', () => {
    expect(withDraft(boardOf({ Done: { type: 'finished' } }), 'QA', qa, qa)).toHaveProperty('refused');
    expect(withDraft({ ...board, problem: 'columns.json cannot be read' }, 'QA', qa, qa)).toEqual({ refused: 'columns.json cannot be read' });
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
    const unread: ColumnDraft = { type: 'in progress', instruction: 'Test it\r\nand push' };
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
  const drawn = (on: Board, draft: ColumnDraft, agents: WelcomeAgent[] = []) => Object.fromEntries(formGroups(on, 'QA', draft, agents).flatMap(({ rows }) => rows).map(({ field, drawing }) => [field, drawing])) as Record<FormField, unknown>;

  it('has a row for every field, an empty one in words', () => {
    expect(drawn(board, { type: 'in progress' })).toMatchObject({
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
    expect(drawn(board, { type: 'in progress', agent: 'opencode' }, agents).model).toMatchObject({ about, text: 'none', isUnset: true });
    expect(drawn(board, { type: 'in progress', agent: 'opencode', model: 'big/one' }, agents).model).not.toHaveProperty('about');
  });

  it('says that pull requests go by the columns\' names only while no column has a setting', () => {
    const notes = (on: Board) => formGroups(on, 'QA', qa, []).flatMap(({ note }) => note ?? []);
    expect(notes(board)).toEqual([]);
    expect(notes(boardOf({ QA: { type: 'in progress' } }))).toHaveLength(1);
  });
});

describe('the lists', () => {
  const agents = [agent('claude', { name: 'Claude Code', models: [{ id: 'opus', goesTo: 'Anthropic' }] }), agent('opencode', { name: 'OpenCode', state: 'missing' })];
  const names = (rows: { name: string }[]) => rows.map(({ name }) => name);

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
    expect(modelRefusal({ type: 'in progress' })).toContain('Choose the agent first');
    expect(modelRefusal({ type: 'in progress', model: 'opus' })).toBeNull();
    expect(names(modelRows(agents, undefined, 'opus', ''))).toEqual(['the agent\'s own', '● opus']);
    expect(modelRows(agents, undefined, 'opus', 'haiku')).toEqual([]);
  });

  it('offers the agent\'s models, the one on now and the one typed', () => {
    expect(names(modelRows(agents, 'claude', 'old', ''))).toEqual(['the agent\'s own', '● old', 'opus']);
    expect(modelRows(agents, 'claude', undefined, 'haiku').at(-1)).toMatchObject({ choice: 'haiku', name: 'Use "haiku"' });
    expect(names(modelRows(agents, 'claude', undefined, 'opus'))).toEqual(['opus']);
  });
});
