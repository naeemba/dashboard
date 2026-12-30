import path from 'node:path';
import { NO_CHOICE } from '../../shared/workers/worker-choice';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Board } from '../../shared/board/board';
import { board as boardOf } from '../../shared/board/test-board';
import { STOP_SETTLE_MS } from './pane-pool';
import { HELD_NEXT, QUEUED_NEXT } from '../actions/pane/queue';
import { NO_PROJECT_FOLDER } from '../projects/page-folder';
import { project, readyRequests } from './session-requests-fixture';
import { STOP_GRACE_MS } from './stop-notices';
import { BUDGET_LET_GO } from './budget-hold';
import { REVIEW_HELD } from '../../shared/workers/done-report';

// The pane pool as the session command reaches it: `pane start`, `queue`, `unqueue`, the cap on
// `run`, and the slots its workers hold and free. The pool's own decisions are pane-pool.test.ts's
// and queue.test.ts's.

const NOTHING_WAITING = { background: 0, scheduled: 0 };
const settled = () => new Promise((resolve) => setImmediate(resolve));
// A turn's end frees its slot only once it settles, and the drain that starts the next entry runs then.
const stopSettles = async () => { vi.advanceTimersByTime(STOP_SETTLE_MS); await settled(); };

beforeEach(() => { vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] }); });
afterEach(() => { vi.useRealTimers(); });

function capped(cap: number) {
  const fake = project();
  fake.ports.pool = { ...fake.ports.pool, cap: () => ({ project: null, total: cap }) };
  const answer = readyRequests(fake.ports);
  const ask = (args: string[]) => answer({ directory: '/work/api', args });
  return { ...fake, answer, ask };
}

// A pool whose project's board holds these cards, the one a short --card is made whole against.
function withCards(...ids: string[]) {
  return cappedWithCards(8, ...ids);
}

function cappedWithCards(cap: number, ...ids: string[]) {
  const fake = project();
  let board: Board = boardOf(ids);
  const holding = (...cards: string[]) => { board = boardOf(cards); };
  fake.ports.pool = { ...fake.ports.pool, cap: () => ({ project: null, total: cap }), board: () => board };
  const answer = readyRequests(fake.ports);
  return { ...fake, answer, holding, ask: (args: string[]) => answer({ directory: '/work/api', args }) };
}

describe('a short --card', () => {
  // `pane start --card 6392d997` was told the card was not on the board while `board show` found it.
  it('runs pane start in the card it starts, refusing one two cards start', async () => {
    const { ask, started, holding } = withCards('card-1');
    expect(await ask(['start', '--card', 'card', 'work it'])).toMatchObject({ ok: true, output: expect.stringContaining('in /work/api.worktrees/card-one') });
    expect(started).toMatchObject([{ cardId: 'card-1' }]);
    holding('card-1', 'card-3');
    expect(await ask(['start', '--card', 'card', 'work it'])).toMatchObject({ ok: false, output: expect.stringContaining('more than one') });
  });

  // A card added while the start waits, whose id also starts with what was typed, does not change it.
  it('runs a queued pane start in the card it was queued for', async () => {
    const { ask, answer, started, holding } = cappedWithCards(1, 'card-1');
    await ask(['start', 'first task']);
    expect((await ask(['start', '--card', 'card', 'work it'])).output).toMatch(/^queued/);
    holding('card-1', 'card-3');
    answer.notify('2:1', 'done', NOTHING_WAITING);
    await stopSettles();
    expect(started).toMatchObject([{}, { cardId: 'card-1' }]);
  });

  it('holds pane start --after on the card it starts', async () => {
    const { ask } = withCards('card-1', 'zeta-card');
    expect(await ask(['start', '--after', 'zeta', 'work it'])).toEqual({ ok: true, output: `queued q1, 1st: after card zeta-card\n${QUEUED_NEXT}` });
  });

  it('runs pane run in the card it starts, refusing one two cards start', async () => {
    const { ask, started, holding } = withCards('card-1');
    await ask(['claim']);
    expect(await ask(['run', '2:1', '--card', 'card', 'work it'])).toMatchObject({ ok: true, output: expect.stringContaining('in /work/api.worktrees/card-one') });
    expect(started).toMatchObject([{ cardId: 'card-1' }]);
    holding('card-1', 'card-3');
    await ask(['claim']);
    expect(await ask(['run', '2:2', '--card', 'card', 'work it'])).toMatchObject({ ok: false, output: expect.stringContaining('more than one') });
    expect(await ask(['landed', '--card', 'card'])).toMatchObject({ ok: false, output: expect.stringContaining('more than one') });
  });
});

describe('pane start', () => {
  it('claims a pane and runs in it at once under the cap', async () => {
    const { ask, started } = capped(1);
    expect(await ask(['start', '--worktree', 'fix it'])).toMatchObject({ ok: true, output: expect.stringContaining('in 2:1, in /work/api.worktrees/fix-the-tests') });
    expect(started).toMatchObject([{ id: '2:1', prompt: expect.stringMatching(/^fix it\n\nOther workers may push/), dispatcherPath: '/work/api' }]);
  });

  // A project without pull requests has every worktree worker push to the same base.
  it('tells a --worktree worker, and main, who else is in a worktree of the project', async () => {
    const { ask, started } = capped(3);
    await ask(['start', '--worktree', 'dedupe the feed']);
    await ask(['start', 'plain run']);
    expect(await ask(['start', '--worktree', 'fix the avatar'])).toMatchObject({
      ok: true, output: expect.stringContaining('(others in worktrees: 2:1 (dedupe the feed); told to pull before it pushes'),
    });
    expect(started.map((each) => each.prompt)).toEqual([
      "dedupe the feed\n\nOther workers may push to this project's base from worktrees of their own. Pull before you push, and tell main the commit you pushed.",
      'plain run',
      'fix the avatar\n\nOthers in worktrees of this project: 2:1 (dedupe the feed). Pull before you push, and tell main the commit you pushed.',
    ]);
  });

  it('queues past the cap, refuses run there, and starts the queued one when a worker is done', async () => {
    const { ask, answer, started, told } = capped(1);
    await ask(['start', 'first task']);
    expect(await ask(['start', 'second task'])).toEqual({ ok: true, output: `queued q2, 1st: 1 running, the total cap is 1\n${QUEUED_NEXT}` });
    expect(await ask(['run', '2:1', 'more'])).toEqual({ ok: false, output: `1 running, the total cap is 1\n${HELD_NEXT}` });
    expect((await ask(['queue'])).output).toMatch(/^q2\t1st\tapi\trun second task\t/);
    // Blocked on a question, it still holds its slot.
    answer.notify('2:1', 'blocked');
    expect(started).toHaveLength(1);
    answer.notify('2:1', 'done', NOTHING_WAITING);
    await settled();
    expect(started).toHaveLength(1);
    await stopSettles();
    expect(started).toMatchObject([{ id: '2:1' }, { id: '2:2', prompt: 'second task' }]);
    expect(told).toContainEqual(expect.stringMatching(/^2 q2 started: started api-.* in 2:2/));
  });

  // kamandsystem's 1:1 stopped as its last background task finished, and that task's notification
  // started its next turn 72 ms later: the drain its Stop ran had started a fifth pane under a cap of 4.
  it('keeps the slot of a worker whose turn ends and starts again before the end settles', async () => {
    const { ask, answer, started } = capped(1);
    await ask(['start', 'first task']);
    await ask(['start', 'second task']);
    answer.notify('2:1', 'done', NOTHING_WAITING);
    vi.advanceTimersByTime(72);
    answer.notify('2:1', 'running');
    await stopSettles();
    expect(started).toHaveLength(1);
  });

  it('keeps a worker paused on its own background work in its slot', async () => {
    const { ask, answer, started } = capped(1);
    await ask(['start', 'first task']);
    await ask(['start', 'second task']);
    answer.notify('2:1', 'done', { background: 1, scheduled: 0 });
    await settled();
    expect(started).toHaveLength(1);
  });

  // A pane main claimed --project crm counts against crm, the page it is on, as start counts it.
  it('refuses run into a pane on another project\'s page at that project\'s cap', async () => {
    const paths = new Map([[2, '/work/api'], [3, '/work/crm']]);
    const fake = project({
      slotOf: (directory) => [...paths].find(([, folder]) => directory.startsWith(folder))?.[0] ?? -1,
      projectPath: (slot) => paths.get(slot),
      openSlots: () => [{ slot: 2, name: 'api' }, { slot: 3, name: 'crm' }],
      findProject: (word) => (word === 'crm' ? { ok: true, name: 'crm', path: '/work/crm' } : { ok: false, message: `no project is called ${word}` }),
      openProject: async () => 3,
    });
    fake.ports.pool = { ...fake.ports.pool, cap: () => ({ project: 1, total: 8 }) };
    const answer = readyRequests(fake.ports);
    const ask = (args: string[]) => answer({ directory: '/work/api', args });
    await ask(['start', '--project', 'crm', 'first task']);
    const claimed = (await ask(['claim', '--project', 'crm'])).output;
    expect(await ask(['run', claimed, 'more'])).toMatchObject({ ok: false, output: expect.stringContaining(HELD_NEXT) });
  });

  it('releases the pane it claimed for a run that is refused', async () => {
    const { ask, closed } = capped(1);
    expect(await ask(['start', '--card', 'card-9', 'work it'])).toEqual({ ok: false, output: 'card card-9 has no worktree — dashboard board ship card-9 makes one and starts an agent in it' });
    expect(closed).toEqual(['2:1']);
  });

  it('refuses a --project projects.yaml does not have, and resolves --in from the asking folder', async () => {
    const { ask, started } = capped(1);
    expect(await ask(['start', '--project', 'nowhere', 'look'])).toEqual({ ok: false, output: 'no project is called nowhere' });
    await ask(['start', '--in', 'packages/web', 'look']);
    expect(started).toMatchObject([{ id: '2:1', directory: path.resolve('/work/api/packages/web') }]);
  });

  it('withdraws what this project queued', async () => {
    const { ask } = capped(0);
    await ask(['start', 'task']);
    expect(await ask(['unqueue', 'q1'])).toEqual({ ok: true, output: 'withdrew q1' });
    expect(await ask(['queue'])).toEqual({ ok: true, output: 'nothing queued' });
  });

  // The workers popup's read of the queue and its withdraw key.
  it('lists the queue for the popup by the slot that queued it, and withdraws for that slot only', async () => {
    const { ask, answer } = capped(0);
    await ask(['start', 'task']);
    expect(answer.queued()).toEqual({
      entries: [{ id: 'q1', dispatcher: 2, project: 'api', place: '1st', about: 'run task', title: 'task', waits: null }],
      held: '0 running, the total cap is 0',
      heldBy: 'cap',
    });
    expect(await answer.unqueue(9, 'q1')).toEqual({ refused: NO_PROJECT_FOLDER });
    expect(await answer.unqueue(2, 'q1')).toEqual({ output: 'withdrew q1' });
    expect(answer.queued()).toEqual({ entries: [], held: null, heldBy: null });
  });
});

describe('a ship or a review the board command starts', () => {
  // The manager's `board ship <id> --project crm`: its main is told how the start goes, and may withdraw it.
  it('belongs to the main of the page the command ran in, else to the card\'s project\'s', async () => {
    const { answer, ask } = capped(0);
    const ship = { projectPath: '/work/crm', cardId: 'c', after: null, first: false, returnTo: null, work: { kind: 'ship', title: 'C', choice: NO_CHOICE } } as const;
    expect(await answer.startCard({ ...ship, askedFrom: '/work/api/packages' })).toEqual({ output: `queued q1, 1st: crm is not open\n${QUEUED_NEXT}` });
    expect(await answer.startCard({ ...ship, cardId: 'd', askedFrom: null })).toEqual({ output: `queued q2, 2nd: crm is not open\n${QUEUED_NEXT}` });
    expect(await ask(['unqueue', 'q1'])).toEqual({ ok: true, output: 'withdrew q1' });
    expect(await ask(['unqueue', 'q2'])).toEqual({ ok: false, output: 'q2 was queued by another project\'s main' });
  });
});

describe('a CI wait', () => {
  it('gives a paused worker\'s slot back, and takes it back ahead of the queue once CI is done', async () => {
    const { ask, answer, started } = capped(1);
    await ask(['start', 'first task']);
    await ask(['start', 'second task']);
    expect(await ask(['ci', '2:1', 'wait', '41'])).toEqual({ ok: true, output: '' });
    // Its turn ends with the wait in the background: the slot goes to the queued start.
    answer.notify('2:1', 'done', { background: 1, scheduled: 0 });
    await stopSettles();
    expect(started).toMatchObject([{ id: '2:1' }, { id: '2:2', prompt: 'second task' }]);
    let back = false;
    void ask(['ci', '2:1', 'resume', '41']).then(() => { back = true; });
    await settled();
    expect(back).toBe(false);
    answer.notify('2:2', 'done', NOTHING_WAITING);
    await stopSettles();
    expect(back).toBe(true);
  });

  // A wait whose process id another process took up reads as live: the next Stop's background count
  // drops it, so the worker's own background work holds the slot again.
  it('stops counting a wait the Stop hook no longer sees in the background', async () => {
    const { ask, answer, started } = capped(1);
    await ask(['start', 'first task']);
    await ask(['ci', '2:1', 'wait', '41']);
    answer.notify('2:1', 'done', NOTHING_WAITING);
    answer.notify('2:1', 'running');
    await ask(['start', 'second task']);
    answer.notify('2:1', 'done', { background: 1, scheduled: 0 });
    await settled();
    expect(answer.pool.ciWaits('2:1')).toBe(0);
    expect(started).toHaveLength(1);
  });

  // Two waits, one killed: a Stop seeing one background task keeps the live wait.
  it('lowers the count to the background a Stop reports, not to none', async () => {
    const { ask, answer } = capped(1);
    await ask(['start', 'first task']);
    await ask(['ci', '2:1', 'wait', '41']);
    await ask(['ci', '2:1', 'wait', '42']);
    answer.notify('2:1', 'done', { background: 1, scheduled: 0 });
    expect(answer.pool.ciWaits('2:1')).toBe(1);
  });

  // workers-decision-11: main's own `pr wait` and `pr land` never wait on the pool, however full.
  it('changes nothing for main and never holds its resume', async () => {
    const { ask } = capped(0);
    expect(await ask(['ci', '2:0', 'wait', '41'])).toEqual({ ok: true, output: '' });
    expect(await ask(['ci', '2:0', 'resume', '41'])).toEqual({ ok: true, output: '' });
  });
});

describe('the usage cap', () => {
  // Five reviews waited 39 to 53 minutes behind the cap while main read only that each review starts next.
  it('says once that it holds the queue, in the done notice of the worker whose review it holds, and when it lets go', async () => {
    const fake = project();
    let budget: string | null = null;
    const status: string[] = [];
    const cards = () => boardOf(['c1']);
    fake.ports.pool = { ...fake.ports.pool, budget: () => budget, board: cards, drainBoard: cards, status: (text, stays) => { status.push(`${stays} ${text}`); } };
    fake.ports.paneCard = (id) => (id === '2:1' ? { id: 'c1', title: 'Fix it', column: 'Review', branch: 'fix-it' } : undefined);
    const answer = readyRequests(fake.ports);
    await answer({ directory: '/work/api', args: ['start', 'fix it'] });
    budget = '45% used, weekly cap 42%: 3 points over the cap';
    const review = { dispatcherPath: '/work/api', projectPath: '/work/api', cardId: 'c1', after: null, first: false, work: { kind: 'review' } };
    await answer.pool.start.call(review);
    answer.pool.drain();
    const holds = `The usage cap holds the queue: ${budget}. Held: q2 review c1 in api.`;
    expect(fake.told).toEqual([`2 ${holds}`]);
    expect(status).toEqual([`true ${holds}`]);
    answer.notify('2:1', 'done', NOTHING_WAITING);
    vi.advanceTimersByTime(STOP_GRACE_MS);
    await settled();
    expect(fake.told[1]).toContain(`no open pr\t${REVIEW_HELD}.`);
    budget = null;
    answer.pool.drain();
    expect(fake.told).toContain(`2 ${BUDGET_LET_GO}`);
    expect(status).toEqual([`true ${holds}`, `false ${BUDGET_LET_GO}`]);
  });
});
