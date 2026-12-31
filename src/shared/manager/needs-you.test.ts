import { describe, expect, it } from 'vitest';
import { type Board, type Card, newColumn } from '../board/board';
import { withPullRequests } from '../board/test-board';
import type { ManagerRow, PaneSummary } from './manager';
import { FAILED_JOB_MS } from '../jobs/job-result';
import { needKey, needsInTurn, needsYou, nextLanding, type MachineReads } from './needs-you';
import type { ListedJob } from '../jobs/listed-job';
import { PANEL_INDEX } from '../panes/terminals';
import { NO_TOTALS } from '../usage/usage';
import type { WorktreeEntry } from '../app/bridge';
import type { PullRequestShown } from '../board/pull-request-status';

const NOW = Date.parse('2026-10-01T12:00:00Z');
const minutesAgo = (minutes: number) => NOW - minutes * 60_000;

const pane = (index: number, state: PaneSummary['state'], lastPrintedAt: number, silentSince: number | null = null): PaneSummary => ({
  index, name: `terminal ${index + 1}`, state, answers: 'character', lastPrintedAt, silentSince, worker: null, tokens: 0, memory: undefined,
  tail: () => [],
});
// A pane main's roster calls stalled, silent since an hour and a half ago, whatever it last printed.
const stalledPane = (index: number, lastPrintedAt = NOW) => pane(index, 'quiet', lastPrintedAt, minutesAgo(90));

const card = (id: string, updatedAt?: string, pullRequest?: number): Card => ({
  id, title: `Card ${id}`, notes: '', priority: 'medium', parent: null, updatedAt, pullRequest,
});

const worktree = (cardId: string, pane: number | null, extra: Partial<WorktreeEntry> = {}): WorktreeEntry => ({
  cardId, title: `Card ${cardId}`, projectPath: '/api', branch: cardId, worktreePath: `/api-${cardId}`,
  pane, startedAt: '2026-10-01T08:00:00Z', ...extra,
});

const row = (panes: PaneSummary[], worktrees: WorktreeEntry[] = []): ManagerRow => ({
  slot: 0, name: 'api', path: '/api', panes, tokens: NO_TOTALS, worktrees,
});

const board = (columns: Record<string, Card[]>): Board => ({
  columns: Object.entries(columns).map(([name, cards]) => (newColumn(name, cards))),
});

const inReview = (of: Card): Board => withPullRequests(board({ Review: [of] }));

const noPulls = () => ({});

// No job in the queue.
const quiet: MachineReads = { jobs: [], now: NOW };

const kinds = (rows: ManagerRow[], boardOf: Board | undefined, dirty: string[] = []) =>
  needsYou(rows, () => boardOf, new Set(dirty), noPulls, quiet).map((need) => need.kind);

describe('needsYou', () => {
  it('lists a pane asking and a pane that died, and leaves a working pane off', () => {
    const rows = [row([pane(0, 'waiting', minutesAgo(5)), pane(1, 'exited', minutesAgo(10)), pane(2, 'quiet', minutesAgo(1))])];
    expect(kinds(rows, undefined)).toEqual(['exited', 'asking']);
  });

  it('puts the oldest first, across projects', () => {
    const rows = [
      row([pane(0, 'waiting', minutesAgo(2))]),
      { ...row([pane(0, 'waiting', minutesAgo(40))]), slot: 1, name: 'web', path: '/web' },
    ];
    expect(needsYou(rows, () => undefined, new Set(), noPulls, quiet).map((need) => need.project)).toEqual(['web', 'api']);
  });

  // A ship puts the card back in Todo on the project's board; the agent moves it on its worktree's.
  it('flags an agent\'s pane exactly when main calls it stalled, from when it went silent, wherever its card sits', () => {
    const shipped = board({ Todo: [card('a')] });
    const [stalled] = needsYou([row([pane(0, 'quiet', 0), stalledPane(1)], [worktree('a', 1)])], () => shipped, new Set(), noPulls, quiet);
    expect(stalled).toMatchObject({ kind: 'stalled', since: minutesAgo(90), target: { kind: 'pane', index: 1 } });
    // Output hours old is not a stall: a hung worker's spinner and a resumed one's silence both lie.
    expect(kinds([row([pane(0, 'quiet', 0), pane(1, 'quiet', minutesAgo(600))], [worktree('a', 1)])], shipped)).toEqual([]);
  });

  it('does not call a quiet pane stalled once its card is in Review, Done or Cancelled', () => {
    const quiet = [stalledPane(0)];
    expect(kinds([row(quiet, [worktree('a', 0)])], inReview(card('a')))).toEqual(['review']);
    expect(kinds([row(quiet, [worktree('a', 0)])], board({ Done: [card('a')] }))).toEqual([]);
    expect(kinds([row(quiet, [worktree('a', 0)])], board({ Cancelled: [card('a')] }))).toEqual([]);
  });

  it('does not list an asking pane twice when an agent is working a card in it', () => {
    const rows = [row([{ ...stalledPane(0), state: 'waiting' }], [worktree('a', 0)])];
    expect(kinds(rows, board({ Todo: [card('a')] }))).toEqual(['asking']);
  });

  it('lists a Review card', () => {
    const review = inReview(card('a', '2026-10-01T09:00:00Z', 31));
    expect(needsYou([row([])], () => review, new Set(), noPulls, quiet)[0]).toMatchObject({
      kind: 'review', subject: '#31 Card a', target: { kind: 'card', cardId: 'a' },
    });
  });

  it('lists a card its column\'s run left there, with how it ended', () => {
    const runs = { a: { column: 'QA', ended: 'failed' as const, reason: 'the button is dead', since: minutesAgo(3) } };
    expect(needsYou([row([])], () => board({ QA: [card('a')] }), new Set(), noPulls, quiet, () => runs)).toMatchObject([
      { kind: 'run', subject: 'Card a · QA: failed', since: minutesAgo(3), target: { kind: 'card', cardId: 'a' } },
    ]);
  });

  it.each(['instruction to read', 'start by hand'] as const)('lists a card whose run waits for the person apart from one that ended: %s', (ended) => {
    const runs = { a: { column: 'QA', ended, reason: '', since: minutesAgo(3) } };
    expect(needsYou([row([])], () => board({ QA: [card('a')] }), new Set(), noPulls, quiet, () => runs)).toMatchObject([
      { kind: 'run-waits', subject: `Card a · QA: ${ended}`, target: { kind: 'card', cardId: 'a' } },
    ]);
  });

  it.each([
    ['the pane of the agent that asks', [worktree('a', 2)], { kind: 'pane', index: 2 }],
    ['the card when no pane is known', [], { kind: 'card', cardId: 'a' }],
  ])('lists a question with its text, and goes to %s', (_where, worktrees, target) => {
    const runs = { a: { column: 'QA', ended: 'question' as const, reason: 'Which login page?', since: minutesAgo(3) } };
    expect(needsYou([row([], worktrees)], () => board({ QA: [card('a')] }), new Set(), noPulls, quiet, () => runs)).toMatchObject([
      { kind: 'question', subject: 'Card a · QA: Which login page?', said: 'Which login page?', target },
    ]);
  });

  it('says both reasons of a card that failed twice', () => {
    const reason = '1. the button is dead 2. the page is blank';
    const runs = { a: { column: 'QA', ended: 'failed twice' as const, reason, since: minutesAgo(3) } };
    expect(needsYou([row([])], () => board({ QA: [card('a')] }), new Set(), noPulls, quiet, () => runs)).toMatchObject([{ kind: 'run-waits', said: reason }]);
  });

  it('lists a Done card whose worktree still holds uncommitted work, and not a clean one', () => {
    const done = board({ Done: [card('a', '2026-10-01T10:00:00Z')] });
    const rows = [row([], [worktree('a', null)])];
    expect(kinds(rows, done, ['/api-a'])).toEqual(['leftover']);
    expect(kinds(rows, done, [])).toEqual([]);
  });

  it('lists a Cancelled card whose worktree git refused to remove, as it does a Done card', () => {
    const cancelled = board({ Cancelled: [card('a', '2026-10-01T10:00:00Z')] });
    expect(kinds([row([], [worktree('a', null)])], cancelled, ['/api-a'])).toEqual(['leftover']);
  });

  it('takes a merged card that waits for a release as a Done one', () => {
    const merged = { ...card('a', '2026-10-01T10:00:00Z', 12), comments: [{ body: 'Pull request #12 merged: Fix login' }] };
    const waiting: Board = { columns: [newColumn('Doing', []), newColumn('Ready to release', [merged], { type: 'in progress', pullRequestMerged: true })] };
    expect(kinds([row([stalledPane(0)], [worktree('a', 0)])], waiting, ['/api-a'])).toEqual(['leftover']);
    expect(kinds([row([stalledPane(0)], [worktree('a', 0)])], waiting)).toEqual([]);
  });

  it('sends Enter on a leftover to its card, which lands with or without a pane', () => {
    const done = board({ Done: [card('a', '2026-10-01T10:00:00Z')] });
    const [leftover] = needsYou([row([], [worktree('a', null)])], () => done, new Set(['/api-a']), noPulls, quiet);
    expect(leftover.target).toEqual({ kind: 'card', cardId: 'a' });
    expect(leftover.worktree?.worktreePath).toBe('/api-a');
  });

  describe('a pull request whose checks failed', () => {
    const url = 'https://github.com/o/r/pull/31';
    const onBoard = (id: string, column = 'Doing') => board({ [column]: [card(id, '2026-10-01T09:00:00Z', 31)] });
    const shown = (status: PullRequestShown['status'], since?: number): Record<string, PullRequestShown> => ({ a: { status, url, since } });
    const listed = (rows: ManagerRow[], cards: Board, pulls: Record<string, PullRequestShown>) => needsYou(rows, () => cards, new Set(), () => pulls, quiet);

    it('is listed from when it went red, among the rest oldest first, and leaves once the checks pass, run again or it closes', () => {
      const needs = listed([row([pane(0, 'waiting', minutesAgo(5))])], onBoard('a'), shown('failed', minutesAgo(20)));
      expect(needs.map((need) => need.kind)).toEqual(['failed', 'asking']);
      expect(needs[0]).toMatchObject({ project: 'api', subject: '#31 Card a', since: minutesAgo(20) });
      for (const status of ['mergeable', 'running', null] as const) expect(listed([row([])], onBoard('a'), shown(status))).toEqual([]);
    });

    it('goes to the pane working the card, else to the pull request', () => {
      expect(listed([row([], [worktree('a', 2)])], onBoard('a'), shown('failed'))[0].target).toEqual({ kind: 'pull-request', cardId: 'a', url, pane: 2 });
      expect(listed([row([], [worktree('a', null)])], onBoard('a'), shown('failed'))[0].target).toEqual({ kind: 'pull-request', cardId: 'a', url, pane: null });
    });

    it('is listed beside its Review card, which says how the pull request stands', () => {
      expect(listed([row([])], inReview(card('a', '2026-10-01T09:00:00Z', 31)), shown('failed', NOW)).map((need) => [need.kind, need.pullRequest]))
        .toEqual([['review', 'failed'], ['failed', undefined]]);
    });

    // The sweep stops asking about a finished card, so its red would never clear.
    it('leaves a Done or Cancelled card off', () => {
      expect(listed([row([])], onBoard('a', 'Done'), shown('failed'))).toEqual([]);
      expect(listed([row([])], onBoard('a', 'Cancelled'), shown('failed'))).toEqual([]);
    });
  });

  describe('a job that failed', () => {
    const ago = (minutes: number) => new Date(minutesAgo(minutes)).toISOString();
    const job = (id: string, ended: string | null, endedAt: string | null, extra: Partial<ListedJob> = {}): ListedJob => ({
      id, state: 'done', command: 'cd /api && pnpm typecheck', folder: '/api', worktree: '/api', project: '/api', worktreeRoots: [], panes: ['0:2'],
      queuedAt: ago(30), startedAt: ago(30), endedAt, log: `/logs/${id}.log`, place: null, waits: null, ended, ...extra,
    });
    const listed = (panes: PaneSummary[], jobs: ListedJob[]) => needsYou([row(panes)], () => undefined, new Set(), noPulls, { ...quiet, jobs });

    it('is listed from when it ended, naming its command and pane, and goes to the pane that ran it while it is open', () => {
      expect(listed([pane(2, 'quiet', NOW)], [job('j1', 'exit 2 after 1m', ago(10))])).toEqual([expect.objectContaining({
        kind: 'job', project: 'api', subject: 'pnpm typecheck · terminal 3', since: minutesAgo(10),
        target: { kind: 'job', id: 'j1', log: '/logs/j1.log', pane: 2 },
      })]);
    });

    it('names an open pane as its own row does, and a gone one by its bare label', () => {
      const named = { ...pane(2, 'quiet', NOW), name: 'fix-the-bug · terminal 3' };
      expect(listed([named], [job('j1', 'exit 2', ago(10))])[0].subject).toBe('pnpm typecheck · fix-the-bug · terminal 3');
      expect(listed([], [job('j1', 'exit 2', ago(10))])[0].subject).toBe('pnpm typecheck · terminal 3');
    });

    it('opens its log once the pane that ran it has gone, or is another project\'s since a restart', () => {
      expect(listed([], [job('j1', 'exit 2', ago(10))])[0].target).toEqual({ kind: 'job', id: 'j1', log: '/logs/j1.log', pane: null });
      expect(listed([pane(2, 'quiet', NOW)], [job('j1', 'exit 2', ago(10), { panes: ['4:2'] })])[0].target).toMatchObject({ pane: null });
    });

    it.each([
      ['a worker\'s', ['0:2'], true],
      ['main\'s', ['0:0'], false],
      ['main\'s, its page\'s slot changed by a restart', ['4:0'], false],
      ['the terminal panel\'s', [`0:${PANEL_INDEX}`], false],
      ['a worker\'s and main\'s both', ['0:2', '0:0'], false],
    ])('is listed whoever ran it, saying whether only workers did: %s', (_whose, panes, isWorkers) => {
      expect(listed([], [job('j1', 'exit 2', ago(10), { panes })]).map((need) => need.isWorkers)).toEqual([isWorkers]);
    });

    it('counts a job the app could not start or stopped as failed', () => {
      expect(listed([], [job('j1', 'did not start: no such folder', ago(5))]).map((need) => need.kind)).toEqual(['job']);
    });

    it('leaves off a job that passed, was cancelled, has not ended, ended an hour ago, or is a project\'s not open', () => {
      const off = [
        job('passed', 'exit 0 after 2m', ago(5)), job('cancelled', 'cancelled by you on the manager', ago(5)),
        job('running', null, null, { state: 'running' }), job('old', 'exit 1', ago(FAILED_JOB_MS / 60_000)),
        job('elsewhere', 'exit 1', ago(5), { project: '/web' }),
      ];
      expect(listed([pane(2, 'quiet', NOW)], off)).toEqual([]);
    });
  });

  describe('a pane near its memory cap', () => {
    const using = (index: number, gigabytes: number, nearSince?: number): PaneSummary => ({
      ...pane(index, 'quiet', NOW), memory: { bytes: gigabytes * 1e9, cap: 6e9, nearSince },
    });
    const listed = (panes: PaneSummary[]) => needsYou([row(panes)], () => undefined, new Set(), noPulls, quiet);

    it('is listed from when the sweep first found it near, goes to the pane, and leaves once it drops below', () => {
      expect(listed([using(0, 5.5, minutesAgo(10)), using(1, 1)])).toEqual([expect.objectContaining({
        kind: 'memory', subject: 'terminal 1', since: minutesAgo(10), target: { kind: 'pane', index: 0 },
      })]);
      expect(listed([using(0, 1, minutesAgo(10))])).toEqual([]);
    });
  });

  it('lists the panes before any board has been read', () => {
    const rows = [row([pane(0, 'waiting', minutesAgo(1))], [worktree('a', 0)])];
    expect(kinds(rows, undefined)).toEqual(['asking']);
  });
});

describe('needKey', () => {
  it('names two items on the same pane apart by what they are', () => {
    const [asking] = needsYou([row([pane(0, 'waiting', minutesAgo(1))])], () => undefined, new Set(), noPulls, quiet);
    const [stalled] = needsYou([row([stalledPane(0)], [worktree('a', 0)])], () => undefined, new Set(), noPulls, quiet);
    expect(asking.target).toEqual(stalled.target);
    expect(needKey(asking)).not.toBe(needKey(stalled));
  });
});

describe('needsInTurn', () => {
  const needs = needsYou(
    [row([pane(0, 'waiting', minutesAgo(30)), pane(1, 'waiting', minutesAgo(20)), pane(2, 'waiting', minutesAgo(10))])],
    () => undefined, new Set(), noPulls, quiet,
  );
  const order = (lastKey: string | null) => needsInTurn(needs, lastKey).map((need) => need.subject);

  it('starts at the oldest when the key has landed nowhere yet', () => {
    expect(order(null)).toEqual(['terminal 1', 'terminal 2', 'terminal 3']);
  });

  it('goes on to the one after the last it landed on, and round to the oldest after the newest', () => {
    expect(order(needKey(needs[0]))).toEqual(['terminal 2', 'terminal 3', 'terminal 1']);
    expect(order(needKey(needs[2]))).toEqual(['terminal 1', 'terminal 2', 'terminal 3']);
  });

  it('starts at the oldest again once the last one it landed on has left the queue', () => {
    expect(order('need:asking:0:9')).toEqual(['terminal 1', 'terminal 2', 'terminal 3']);
  });
});

describe('nextLanding', () => {
  const needs = needsYou(
    [row([pane(0, 'waiting', minutesAgo(30)), pane(1, 'waiting', minutesAgo(20)), pane(2, 'waiting', minutesAgo(10))])],
    () => undefined, new Set(), noPulls, quiet,
  );
  const landAll = () => '';

  it('reaches the second item on the second press', () => {
    const first = nextLanding(needs, null, landAll);
    expect(first).toEqual({ landedOn: needKey(needs[0]), reason: '' });
    expect(nextLanding(needs, first.landedOn, landAll)).toEqual({ landedOn: needKey(needs[1]), reason: '' });
  });

  it('skips an item it cannot land on and does not remember it', () => {
    const tried: string[] = [];
    const result = nextLanding(needs, null, (need) => {
      tried.push(need.subject);
      return need === needs[0] ? 'Gone' : '';
    });
    expect(tried).toEqual(['terminal 1', 'terminal 2']);
    expect(result).toEqual({ landedOn: needKey(needs[1]), reason: '' });
  });

  it('says the first reason, and lands nowhere, when no item can be landed on', () => {
    const result = nextLanding(needs, null, (need) => `No ${need.subject}`);
    expect(result).toEqual({ landedOn: null, reason: 'No terminal 1' });
  });

  it('says nothing needs you when the queue is empty', () => {
    expect(nextLanding([], null, landAll)).toEqual({ landedOn: null, reason: 'Nothing needs you' });
  });
});
