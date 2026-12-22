import { describe, expect, it } from 'vitest';
import type { Board, Card } from '../../shared/board/board';
import type { PullRequestShown } from '../../shared/board/pull-request-status';
import type { ManagerLine, ManagerRow, PaneSummary } from '../../shared/manager/manager';
import type { Need } from '../../shared/manager/needs-you';
import { NO_TOTALS } from '../../shared/usage/usage';
import { heldFocus, previewFocus, previewOf, type Preview, type PreviewReads } from './preview';

const card = (id: string, fields: Partial<Card> = {}): Card => ({
  id, title: id, notes: '', priority: 'medium', parent: null, ...fields,
});

const pane = (fields: Partial<PaneSummary> = {}): PaneSummary => ({
  index: 0, name: 'terminal 1', state: 'quiet', answers: 'character', lastPrintedAt: 0, silentSince: null,
  worker: null, tokens: 0, memory: undefined, tail: () => [], lastPrinted: () => '', ...fields,
});

const asking = pane({
  index: 2, name: 'terminal 3', state: 'waiting', answers: 'digit', tail: () => ['Run pnpm test?', '1. Yes', '2. No'],
});

const row = (panes: PaneSummary[]): ManagerRow => ({ slot: 1, name: 'shop', path: '/shop', panes, tokens: NO_TOTALS, worktrees: [] });

const board: Board = { columns: [{ name: 'Review', cards: [card('c1', { branch: 'fix-cart', pullRequest: 12 })] }] };

function reads(pulls: Record<string, PullRequestShown> = {}): PreviewReads {
  return { rows: [row([asking])], boardOf: () => board, pullRequestsOf: () => pulls };
}

const need = (fields: Partial<Need>): ManagerLine => ({
  kind: 'need',
  need: { kind: 'review', slot: 1, project: 'shop', projectPath: '/shop', subject: '#12 c1', since: 0, target: { kind: 'card', cardId: 'c1' }, ...fields },
});

describe('previewOf', () => {
  it('shows a question with its numbered answers as rows, for its pane row and its Needs you row alike', () => {
    const expected = { lines: ['Run pnpm test?'], answers: ['1. Yes', '2. No'] };
    expect(previewOf({ kind: 'pane', slot: 1, pane: asking }, reads())).toMatchObject({ heading: 'terminal 3 · waiting', ...expected });
    expect(previewOf(need({ kind: 'asking', subject: 'terminal 3', target: { kind: 'pane', index: 2 }, answers: 'digit' }), reads()))
      .toMatchObject({ heading: 'shop · terminal 3 · asking', ...expected });
  });

  // A shell takes any character, so its menu stays text to read rather than rows to walk.
  it('shows a pane that takes no digit as its tail, with no answers', () => {
    const shell = pane({ state: 'waiting', tail: () => ['Overwrite? [y/N]'] });
    expect(previewOf({ kind: 'pane', slot: 1, pane: shell }, reads())).toMatchObject({ lines: ['Overwrite? [y/N]'], answers: [] });
  });

  it('shows a card\'s column and flight line', () => {
    expect(previewOf(need({}), reads({ c1: { status: 'running', url: 'u' } }))?.lines).toEqual(['Review · fix-cart · #12 · ◌']);
  });

  it('names the checks a red pull request failed on', () => {
    const failed = need({ kind: 'failed', target: { kind: 'pull-request', cardId: 'c1', url: 'u', pane: null } });
    expect(previewOf(failed, reads({ c1: { status: 'failed', url: 'u', failedChecks: ['lint', 'test'] } }))?.lines)
      .toEqual(['Review · fix-cart · #12 · ✗', 'Failed checks:', '  lint', '  test']);
  });

  it('shows a worktree with no card by its branch, and a project by what its panes want', () => {
    const worktree = { title: 'scratch', branch: 'try-it', worktreePath: '/w', projectPath: '/shop', entry: null, bytes: null };
    expect(previewOf({ kind: 'worktree', slot: 1, worktree }, reads())?.lines).toEqual(['try-it']);
    expect(previewOf({ kind: 'project', row: row([asking]), open: false }, reads())?.lines).toEqual(['1 waiting']);
  });

  it('shows a worktree with a card by the card, and by its branch once the board no longer holds the card', () => {
    const worktree = (cardId: string) => ({
      title: 'fix cart', branch: 'fix-cart', worktreePath: '/w', projectPath: '/shop', bytes: null,
      entry: { cardId, title: 'fix cart', projectPath: '/shop', branch: 'fix-cart', worktreePath: '/w', pane: null, startedAt: '', reviewing: false },
    });
    const running = reads({ c1: { status: 'running', url: 'u' } });
    expect(previewOf({ kind: 'worktree', slot: 1, worktree: worktree('c1') }, running)?.lines).toEqual(['Review · fix-cart · #12 · ◌']);
    expect(previewOf({ kind: 'worktree', slot: 1, worktree: worktree('gone') }, running)?.lines).toEqual(['fix-cart']);
  });

  it('shows an away event by what it points at, and the away count by its words alone', () => {
    const event = { slot: 1, project: 'shop', projectPath: '/shop', subject: '#12 c1', part: 'done' as const, at: 0, target: { kind: 'card' as const, cardId: 'c1' } };
    expect(previewOf({ kind: 'away-event', event }, reads({ c1: { status: 'running', url: 'u' } })))
      .toMatchObject({ heading: 'shop · #12 c1', lines: ['Review · fix-cart · #12 · ◌'], answers: [] });
    expect(previewOf({ kind: 'away', part: 'done', count: 2, open: false }, reads())).toMatchObject({ lines: [], answers: [] });
  });

  it('shows a failed job by its log', () => {
    const job = need({ kind: 'job', subject: 'pnpm test', target: { kind: 'job', id: 'j1', log: '/jobs/j1.log', pane: null } });
    expect(previewOf(job, reads())).toMatchObject({ lines: ['Log: /jobs/j1.log'], answers: [] });
  });

  it('shows nothing with nothing selected', () => {
    expect(previewOf(undefined, reads())).toBeNull();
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
  const question = (lines: string[], answers: string[]): Preview => ({ heading: 'terminal 3 · waiting', lines, answers });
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
});
