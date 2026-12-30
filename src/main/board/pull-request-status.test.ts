import { describe, expect, it } from 'vitest';
import { columnNamed, type Board, type Card } from '../../shared/board/board';
import { formerBoard } from '../../shared/board/test-board';
import { flightLine } from '../../shared/board/pull-request-status';
import { pullRequestComment, type PullRequest } from './pull-request-column';
import { checksPassed, failedCheckNames, onlySkipped, pullRequestStatus, pullRequestStatuses } from './pull-request-status';

function pull(fields: Record<string, unknown> = {}, state: PullRequest['state'] = 'OPEN'): PullRequest {
  return { number: 12, state, title: 'Fix login', url: 'https://github.com/o/r/pull/12', ...fields } as PullRequest;
}

const passed = { __typename: 'CheckRun', status: 'COMPLETED', conclusion: 'SUCCESS' };
const running = { __typename: 'CheckRun', status: 'IN_PROGRESS', conclusion: null };
const failed = { __typename: 'CheckRun', status: 'COMPLETED', conclusion: 'FAILURE' };
const skipped = { __typename: 'CheckRun', status: 'COMPLETED', conclusion: 'SKIPPED' };

// Seen: a draft's pushes whose runs all skipped, called green by a wait (new-crm #1328).
describe('skipped checks', () => {
  it('are no pass on their own, and no failure beside one that passed', () => {
    expect(onlySkipped([skipped, { ...skipped, conclusion: 'NEUTRAL' }])).toBe(true);
    expect(onlySkipped([skipped, passed])).toBe(false);
    expect(onlySkipped([])).toBe(false);
    expect(onlySkipped(undefined)).toBe(false);
    expect(onlySkipped([null])).toBe(false);
    expect(checksPassed(pull({ statusCheckRollup: [skipped] }))).toBe(false);
    expect(checksPassed(pull({ statusCheckRollup: [skipped, passed] }))).toBe(true);
    expect(checksPassed(pull({ statusCheckRollup: [skipped, running] }))).toBe(false);
  });
});

describe('failedCheckNames', () => {
  it('names a failed check run by its name and a failed commit status by its context', () => {
    const status = { __typename: 'StatusContext', state: 'ERROR', context: 'ci/deploy' };
    expect(failedCheckNames([{ ...passed, name: 'test' }, { ...failed, name: 'lint' }, status, failed, null])).toEqual(['lint', 'ci/deploy']);
    expect(failedCheckNames(undefined)).toEqual([]);
  });
});

describe('pullRequestStatus', () => {
  it('says merged, then a failed check, a running one, the approval, whether it can merge', () => {
    expect(pullRequestStatus(pull({ statusCheckRollup: [failed] }, 'MERGED'))).toBe('merged');
    expect(pullRequestStatus(pull({ mergeable: 'MERGEABLE' }, 'CLOSED'))).toBeNull();
    expect(pullRequestStatus(pull({ statusCheckRollup: [running, failed], reviewDecision: 'APPROVED' }))).toBe('failed');
    expect(pullRequestStatus(pull({ statusCheckRollup: [passed, running], reviewDecision: 'APPROVED' }))).toBe('running');
    expect(pullRequestStatus(pull({ statusCheckRollup: [passed], reviewDecision: 'APPROVED', mergeable: 'MERGEABLE' }))).toBe('approved');
    expect(pullRequestStatus(pull({ statusCheckRollup: [passed], reviewDecision: '', mergeable: 'MERGEABLE' }))).toBe('mergeable');
    expect(pullRequestStatus(pull({ statusCheckRollup: [passed], mergeable: 'CONFLICTING' }))).toBeNull();
    expect(pullRequestStatus(pull({ statusCheckRollup: [passed], reviewDecision: 'REVIEW_REQUIRED', mergeable: 'MERGEABLE' }))).toBeNull();
    expect(pullRequestStatus(pull({ statusCheckRollup: [passed], reviewDecision: 'CHANGES_REQUESTED', mergeable: 'MERGEABLE' }))).toBeNull();
  });

  // A commit status, from an outside service, has a state and no status.
  it('reads a commit status by its state', () => {
    expect(pullRequestStatus(pull({ statusCheckRollup: [{ __typename: 'StatusContext', state: 'PENDING' }] }))).toBe('running');
    expect(pullRequestStatus(pull({ statusCheckRollup: [{ __typename: 'StatusContext', state: 'ERROR' }] }))).toBe('failed');
    expect(pullRequestStatus(pull({ statusCheckRollup: [{ __typename: 'StatusContext', state: 'SUCCESS' }], mergeable: 'MERGEABLE' }))).toBe('mergeable');
  });
});

function boardOf(...cards: Partial<Card>[]): Board {
  const board = formerBoard();
  board.columns[columnNamed(board, 'Review')].cards.push(...cards.map((fields, index) =>
    ({ id: `card-${index}`, title: 'Fix login', notes: '', priority: 'medium', parent: null, ...fields } as Card)));
  return board;
}

describe('pullRequestStatuses', () => {
  it('tells a change apart from the same answer again', () => {
    const statuses = pullRequestStatuses();
    const url = 'https://github.com/o/r/pull/12';
    expect(statuses.record('/p', 'fix-login', { status: 'running', url })).toBe(true);
    expect(statuses.record('/p', 'fix-login', { status: 'running', url })).toBe(false);
    expect(statuses.record('/p', 'fix-login', { status: 'failed', url })).toBe(true);
    expect(statuses.record('/p', 'fix-login', { status: 'failed', url: `${url}3` })).toBe(true);
    expect(statuses.record('/p', 'fix-login', { status: 'failed', url: `${url}3`, failedChecks: ['lint'] })).toBe(true);
    expect(statuses.record('/p', 'fix-login', { status: 'failed', url: `${url}3`, failedChecks: ['lint'] })).toBe(false);
    expect(statuses.record('/p', 'other', null)).toBe(false);
  });

  // The merged card is never asked about again, so after a restart only its trail says merged.
  it('gives each card its branch\'s glyph, and merged from the trail without asking', () => {
    const statuses = pullRequestStatuses(() => 5);
    const url = 'https://github.com/o/r/pull/12';
    statuses.record('/p', 'fix-login', { status: 'approved', url });
    statuses.record('/p', 'quiet', { status: null, url });
    statuses.record('/q', 'other', { status: 'failed', url });
    const board = boardOf(
      { branch: 'fix-login', pullRequest: 12 },
      { branch: 'other', pullRequest: 13 },
      { branch: 'done', pullRequest: 12, comments: [{ body: pullRequestComment(pull({}, 'MERGED')) }] },
      {},
      { branch: 'quiet', pullRequest: 14 },
    );
    expect(statuses.of('/p', board)).toEqual({
      'card-0': { status: 'approved', url, since: 5, turned: false },
      'card-2': { status: 'merged', url: null },
      'card-4': { status: null, url, since: 5, turned: false },
    });
  });

  // A card asked nothing since the restart still opens: its address is built from the project's.
  it('builds the address of a pull request gh has not answered for', () => {
    const statuses = pullRequestStatuses(() => 1, (projectPath, number) => `https://github.com/o/r/pull/${number}`);
    const url = 'https://github.com/o/r/pull/12';
    statuses.record('/p', 'open', { status: 'running', url });
    const board = boardOf(
      { branch: 'done', pullRequest: 9, comments: [{ body: pullRequestComment(pull({ number: 9 }, 'MERGED')) }] },
      { branch: 'cancelled', pullRequest: 10 },
      { branch: 'open', pullRequest: 12 },
      { branch: 'none' },
    );
    expect(statuses.of('/p', board)).toEqual({
      'card-0': { status: 'merged', url: 'https://github.com/o/r/pull/9' },
      'card-1': { status: null, url: 'https://github.com/o/r/pull/10' },
      'card-2': { status: 'running', url, since: 1, turned: false },
    });
  });

  // Needs you ages a red pull request from when it went red, not from each sweep that found it so.
  it('keeps when a status was first seen until the status changes', () => {
    let now = 1;
    const statuses = pullRequestStatuses(() => now);
    const url = 'https://github.com/o/r/pull/12';
    statuses.record('/p', 'fix-login', { status: 'failed', url });
    now = 2;
    statuses.record('/p', 'fix-login', { status: 'failed', url });
    const board = boardOf({ branch: 'fix-login', pullRequest: 12 });
    expect(statuses.of('/p', board)).toEqual({ 'card-0': { status: 'failed', url, since: 1, turned: false } });
    statuses.record('/p', 'fix-login', { status: 'running', url });
    expect(statuses.of('/p', board)['card-0'].since).toBe(2);
  });

  // After a restart every open pull request is found at the first sweep; only a later change is news.
  it('says a status turned only when an earlier sweep saw the branch', () => {
    const statuses = pullRequestStatuses(() => 1);
    const url = 'https://github.com/o/r/pull/12';
    const board = boardOf({ branch: 'fix-login', pullRequest: 12 }, { branch: 'new', pullRequest: 13 });
    statuses.record('/p', 'fix-login', { status: 'failed', url });
    statuses.record('/p', 'new', null);
    statuses.record('/p', 'new', { status: 'running', url });
    expect(statuses.of('/p', board)['card-0'].turned).toBe(false);
    expect(statuses.of('/p', board)['card-1'].turned).toBe(true);
    statuses.record('/p', 'fix-login', { status: 'running', url });
    statuses.record('/p', 'fix-login', { status: 'running', url });
    expect(statuses.of('/p', board)['card-0'].turned).toBe(true);
  });
});

describe('flightLine', () => {
  it('puts the glyph after the branch and the number', () => {
    const [card] = boardOf({ branch: 'fix-login', pullRequest: 12 }).columns[columnNamed(formerBoard(), 'Review')].cards;
    expect(flightLine(card, 'approved')).toBe('fix-login · #12 · ✓');
    expect(flightLine(card, undefined)).toBe('fix-login · #12');
  });
});
