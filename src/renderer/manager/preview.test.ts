import { describe, expect, it } from 'vitest';
import { type Board, type Card, newColumn } from '../../shared/board/board';
import type { PullRequestShown } from '../../shared/board/pull-request-status';
import { paneAge, type ManagerLine, type ManagerRow, type PaneSummary, type ProjectMember } from '../../shared/manager/manager';
import type { Need } from '../../shared/manager/needs-you';
import { NO_TOTALS } from '../../shared/usage/usage';
import { EMPTY_LOG } from '../../shared/jobs/job-result';
import { focusedMember, heldFocus, jobLines, previewFocus, previewHint, previewOf, type Preview, type PreviewReads } from './preview';

const card = (id: string, fields: Partial<Card> = {}): Card => ({
  id, title: id, notes: '', priority: 'medium', parent: null, ...fields,
});

const pane = (fields: Partial<PaneSummary> = {}): PaneSummary => ({
  index: 0, name: 'terminal 1', state: 'quiet', answers: 'character', lastPrintedAt: 0, silentSince: null,
  worker: null, tokens: 0, memory: undefined, tail: () => [], ...fields,
});

const asking = pane({
  index: 2, name: 'terminal 3', state: 'waiting', answers: 'digit', tail: () => ['Run pnpm test?', '1. Yes', '2. No'],
});

const row = (panes: PaneSummary[]): ManagerRow => ({ slot: 1, name: 'shop', path: '/shop', panes, tokens: NO_TOTALS, worktrees: [] });

const board: Board = { columns: [newColumn('Review', [card('c1', { branch: 'fix-cart', pullRequest: 12, assignee: 'Sara' })])] };

function reads(pulls: Record<string, PullRequestShown> = {}): PreviewReads {
  return {
    rows: [row([asking])], boardOf: () => board, pullRequestsOf: () => pulls, worktreesOf: () => [],
    dirtyText: (worktreePath) => (worktreePath === '/w' ? 'dirty' : 'clean'), jobTail: () => undefined,
  };
}

const need = (fields: Partial<Need>): ManagerLine => ({
  kind: 'need',
  need: { kind: 'review', slot: 1, project: 'shop', projectPath: '/shop', subject: '#12 c1', since: 0, target: { kind: 'card', cardId: 'c1' }, ...fields },
});

const cardRows = (pull: string, project = 'shop') => [
  'Column: Review', 'Priority: Medium', 'Worked by: Sara', `Project: ${project}`, 'Branch: fix-cart', `Pull request: ${pull}`,
];

const rowsOf = (preview: Preview | null) => preview?.properties.flatMap((group) => group.properties)
  .map(({ label, value }) => `${label}: ${value}`);

describe('previewOf', () => {
  it('shows a question with its numbered answers as rows, for its pane row and its Needs you row alike', () => {
    const expected = { lines: ['Run pnpm test?'], items: ['1. Yes', '2. No'], members: [] };
    expect(previewOf({ kind: 'pane', slot: 1, pane: asking }, reads())).toMatchObject({ heading: 'terminal 3 · waiting', ...expected });
    expect(previewOf(need({ kind: 'asking', subject: 'terminal 3', target: { kind: 'pane', index: 2 }, answers: 'digit' }), reads()))
      .toMatchObject({ heading: 'shop · terminal 3 · asking', ...expected });
  });

  // A shell takes any character, so its menu stays text to read rather than rows to walk.
  it('shows a pane that takes no digit as its tail, with no answers', () => {
    const shell = pane({ state: 'waiting', tail: () => ['Overwrite? [y/N]'] });
    expect(previewOf({ kind: 'pane', slot: 1, pane: shell }, reads())).toMatchObject({ lines: ['Overwrite? [y/N]'], items: [] });
  });

  it('shows a card as rows to read, its pull request with its glyph', () => {
    const shown = previewOf(need({}), reads({ c1: { status: 'running', url: 'u' } }));
    expect(rowsOf(shown)).toEqual(cardRows('◌ #12 · checks running'));
    expect(shown).toMatchObject({ lines: [], items: [] });
    expect(shown?.properties.flatMap((group) => group.properties).filter((property) => property.action)).toEqual([]);
  });

  it("hangs the agent's pane off the person above it, as the card's window does", () => {
    const worked: Board = { columns: [newColumn('Review', [card('c1', { assignee: 'Sara', agent: 'terminal 2' })])] };
    const shown = previewOf(need({}), { ...reads(), boardOf: () => worked });
    const properties = shown?.properties.flatMap((group) => group.properties);
    expect(properties?.find(({ value }) => value === 'terminal 2')).toMatchObject({ under: true });
  });

  it('says No one on a card nobody is assigned', () => {
    const unassigned: Board = { columns: [newColumn('Review', [card('c1')])] };
    const shown = previewOf(need({}), { ...reads(), boardOf: () => unassigned });
    const properties = shown?.properties.flatMap((group) => group.properties);
    expect(properties?.find(({ label }) => label === 'Worked by')).toMatchObject({ value: null, unset: 'No one' });
  });

  it('shows the whole of what an item says first', () => {
    const shown = previewOf(need({ kind: 'question', said: 'Which login page?' }), reads());
    expect(shown?.lines).toEqual(['Which login page?']);
    expect(rowsOf(shown)).toEqual(cardRows('#12'));
  });

  it('names the checks a red pull request failed on', () => {
    const failed = need({ kind: 'failed', target: { kind: 'pull-request', cardId: 'c1', url: 'u', pane: null } });
    expect(rowsOf(previewOf(failed, reads({ c1: { status: 'failed', url: 'u', failedChecks: ['lint', 'test'] } }))))
      .toEqual([...cardRows('✗ #12 · checks failed'), 'Failed check: lint', 'Failed check: test']);
  });

  it('shows a worktree with no card by its branch, and a project by what its panes want', () => {
    const worktree = { title: 'scratch', branch: 'try-it', worktreePath: '/w', projectPath: '/shop', entry: null, bytes: null };
    expect(previewOf({ kind: 'worktree', slot: 1, worktree }, reads())?.lines).toEqual(['try-it']);
    expect(previewOf({ kind: 'project', row: row([asking]) }, reads())?.lines).toEqual(['1 waiting']);
  });

  // Enter on a project walks these: each row is its pane's or its worktree's line (manager-decision-9).
  it("lists a project's panes, then its worktrees, with the line behind each", () => {
    const found = { projectPath: '/shop', worktreePath: '/w', branch: 'try-it', dirty: true, unreadable: false, bytes: null };
    const quiet = pane({ name: 'main', lastPrintedAt: 1000, tokens: 1500, memory: { bytes: 2048, cap: null } });
    const shipped = {
      cardId: 'c1', title: 'fix cart', projectPath: '/shop', branch: 'fix-cart', worktreePath: '/r', pane: 2, startedAt: '',
    };
    const project = { ...row([quiet, asking]), worktrees: [shipped] };
    const shown = previewOf({ kind: 'project', row: project }, { ...reads(), worktreesOf: () => [found] });
    expect(shown?.items).toEqual([
      `main · ${paneAge(1000)} · 1.5K · 2.0 KB`, 'terminal 3 · waiting', 'fix cart · clean', 'w · dirty',
    ]);
    expect(shown?.members.map((line) => line.kind)).toEqual(['pane', 'pane', 'worktree', 'worktree']);
  });

  it('shows a worktree with a card by the card and its project\'s name, and by its branch once the board no longer holds the card', () => {
    const worktree = (cardId: string) => ({
      title: 'fix cart', branch: 'fix-cart', worktreePath: '/w', projectPath: '/work/shop-v2', bytes: null,
      entry: { cardId, title: 'fix cart', projectPath: '/work/shop-v2', branch: 'fix-cart', worktreePath: '/w', pane: null, startedAt: '' },
    });
    const shop = { ...row([]), name: 'Shop', path: '/work/shop-v2' };
    const running = { ...reads({ c1: { status: 'running', url: 'u' } }), rows: [shop] };
    expect(rowsOf(previewOf({ kind: 'worktree', slot: 1, worktree: worktree('c1') }, running)))
      .toEqual(cardRows('◌ #12 · checks running', 'Shop'));
    expect(previewOf({ kind: 'worktree', slot: 1, worktree: worktree('gone') }, running)?.lines).toEqual(['fix-cart']);
  });

  it('shows an away event by what it points at, and the away count by its words alone', () => {
    const event = { slot: 1, project: 'shop', projectPath: '/shop', subject: '#12 c1', part: 'done' as const, at: 0, target: { kind: 'card' as const, cardId: 'c1' } };
    const shown = previewOf({ kind: 'away-event', event }, reads({ c1: { status: 'running', url: 'u' } }));
    expect(shown?.heading).toBe('shop · #12 c1');
    expect(rowsOf(shown)).toEqual(cardRows('◌ #12 · checks running'));
    expect(previewOf({ kind: 'away', part: 'done', count: 2, open: false }, reads())).toMatchObject({ lines: [], items: [] });
  });

  it('shows a failed job by its log, then the log\'s end once read', () => {
    const job = need({ kind: 'job', subject: 'pnpm test', target: { kind: 'job', id: 'j1', log: '/jobs/j1.log', pane: null } });
    expect(previewOf(job, reads())).toMatchObject({ lines: ['Log: /jobs/j1.log', 'Reading its end…'], items: [] });
    const read: PreviewReads = { ...reads(), jobTail: (id) => (id === 'j1' ? { kind: 'lines', lines: ['FAIL a.test.ts'] } : undefined) };
    expect(previewOf(job, read)?.lines).toEqual(['Log: /jobs/j1.log', '', 'FAIL a.test.ts']);
  });

  it('shows nothing with nothing selected', () => {
    expect(previewOf(undefined, reads())).toBeNull();
  });
});

describe('jobLines', () => {
  it('says the log is empty, the job no longer kept, or why the end was not read', () => {
    expect(jobLines('/l', { kind: 'lines', lines: [] })).toEqual(['Log: /l', '', EMPTY_LOG]);
    expect(jobLines('/l', { kind: 'gone' })).toEqual(['Log: /l', 'The queue keeps this job no more.']);
    expect(jobLines('/l', { kind: 'failed', reason: 'EACCES' })).toEqual(['Log: /l', 'Not read: EACCES']);
  });
});

describe('previewFocus', () => {
  it('goes in on Right and out on Left only while there are answers', () => {
    expect(previewFocus(null, 'right', 0)).toBeNull();
    expect(previewFocus(null, 'right', 3)).toBe(0);
    expect(previewFocus(2, 'left', 3)).toBeNull();
  });

  it('walks the answers with Up and Down, stopping at either end', () => {
    expect(previewFocus(0, 'down', 2)).toBe(1);
    expect(previewFocus(1, 'down', 2)).toBe(1);
    expect(previewFocus(0, 'up', 2)).toBe(0);
  });

  it('stays on the answer it is on at Right', () => {
    expect(previewFocus(1, 'right', 3)).toBe(1);
  });
});

// The question was answered or changed under the highlight.
describe('heldFocus', () => {
  const question = (lines: string[], items: string[]): Preview => ({ heading: 'terminal 3 · waiting', lines, properties: [], items, members: [] });
  const first = question(['Run pnpm test?'], ['1. Yes', '2. Yes, always', '3. No']);

  it('goes back to the list once the answers are gone, and stays off it while on the list', () => {
    expect(heldFocus(1, first, question([], []))).toBeNull();
    expect(heldFocus(1, first, null)).toBeNull();
    expect(heldFocus(null, first, first)).toBeNull();
  });

  it('goes back to the list when another question takes this one\'s place', () => {
    expect(heldFocus(1, first, question(['Run rm -rf dist?'], ['1. Yes', '2. Yes, always', '3. No']))).toBeNull();
    expect(heldFocus(1, first, first)).toBe(1);
  });

  // The list's ages tick under the keyboard, and a worktree removed leaves the one below in its place.
  it('stays on the same pane or worktree of a project wherever it moved, or at the place of one gone', () => {
    const member = (index: number): ProjectMember => ({ kind: 'pane', slot: 1, pane: pane({ index }) });
    const project = (indexes: number[]): Preview => ({
      heading: 'shop', lines: [], properties: [], items: indexes.map((index) => `pane ${index} · ${Date.now()}`), members: indexes.map(member),
    });
    expect(heldFocus(1, project([0, 1, 2]), project([5, 0, 1, 2]))).toBe(2);
    expect(heldFocus(1, project([0, 1, 2]), project([0, 2]))).toBe(1);
    expect(heldFocus(1, question(['?'], ['1. Yes', '2. No']), project([0, 1]))).toBe(1);
    expect(heldFocus(0, project([0]), project([]))).toBeNull();
  });
});

describe('focusedMember', () => {
  it('is the project line the keyboard is on, and nothing on a question or on the list', () => {
    const line: ProjectMember = { kind: 'pane', slot: 1, pane: asking };
    const project: Preview = { heading: 'shop', lines: [], properties: [], items: ['terminal 3'], members: [line] };
    expect(focusedMember(project, 0)).toBe(line);
    expect(focusedMember(project, null)).toBeNull();
    expect(focusedMember({ ...project, members: [] }, 0)).toBeNull();
  });
});

describe('previewHint', () => {
  const binding = (action: string) => ({ 'manager-open': 'Enter', 'manager-select-left': '←', 'manager-select-right': '→' })[action] ?? action;
  const project: Preview = { heading: 'shop', lines: [], properties: [], items: ['terminal 3'], members: [{ kind: 'pane', slot: 1, pane: asking }] };

  it('offers Enter into a project from the list, then Enter there and Left back once in', () => {
    expect(previewHint(project, null, binding)).toBe('Enter walks them');
    expect(previewHint(project, 0, binding)).toBe('Enter goes there · ← goes back to the list');
  });

  it('offers a digit or Right on a question', () => {
    expect(previewHint({ ...project, members: [] }, null, binding)).toBe('A digit answers · → walks the answers');
  });
});
