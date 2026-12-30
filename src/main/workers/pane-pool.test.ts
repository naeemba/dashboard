import { describe, expect, it } from 'vitest';
import { NO_CHOICE } from '../../shared/workers/worker-choice';
import { BACKLOG_COLUMN, moveCardById, newColumn, unlistedColumn, type Board } from '../../shared/board/board';
import { boardWith } from '../../shared/board/test-board';
import type { Settings } from '../../shared/settings/settings';
import { budgetHold, capReached, entryTitle, holdsSlot, STOP_SETTLE_MS, liveWaits, nextResume, withdrawnColumn, nextToStart, startWait, NO_WAITS, ordinal, placed, queueRefusal, queueText, queueWaits, queuedWork, readiness, type QueueEntry, type Readiness, type Resumer } from './pane-pool';

const entry = (id: string, over: Partial<QueueEntry> = {}): QueueEntry => ({
  id, dispatcherPath: '/work/api', projectPath: '/work/api', cardId: null, after: null, returnTo: null, queuedAt: '2026-11-26T12:00:00.000Z',
  work: { kind: 'run', project: null, prompt: 'fix the tests', card: null, worktree: true, folder: null, as: null, choice: NO_CHOICE }, ...over,
});

// A board with cards a and b in Backlog, each moved to the column given.
function board(columns: Record<string, number> = {}): Board {
  let made = boardWith(BACKLOG_COLUMN, 'a', 'b');
  for (const [id, column] of Object.entries(columns)) made = moveCardById(made, id, column) ?? made;
  return made;
}
const DONE = 5;
const CANCELLED = 6;

const ready: Readiness = { state: 'ready', why: '' };

describe('holdsSlot', () => {
  const look = { mainsWorker: true, state: undefined, waiting: undefined, workIn: false, ciWaits: 0, quietFor: STOP_SETTLE_MS };
  const paused = { background: 1, scheduled: 0 };

  it('holds one for a worker running, blocked or paused on its own background work', () => {
    expect(holdsSlot(look)).toBe(true);
    expect(holdsSlot({ ...look, state: 'running' })).toBe(true);
    expect(holdsSlot({ ...look, state: 'blocked' })).toBe(true);
    expect(holdsSlot({ ...look, state: 'done', waiting: paused })).toBe(true);
  });

  it('frees it once done, or paused with its work in, and never holds one for what is no main\'s worker', () => {
    expect(holdsSlot({ ...look, state: 'done' })).toBe(false);
    expect(holdsSlot({ ...look, state: 'done', waiting: paused, workIn: true })).toBe(false);
    expect(holdsSlot({ ...look, mainsWorker: false })).toBe(false);
  });

  // workers-decision-11: a CI wait gives its slot back, a test run beside it keeps it.
  it('frees it while a pause\'s only background work is waiting on CI, and never for one running', () => {
    expect(holdsSlot({ ...look, state: 'done', waiting: paused, ciWaits: 1 })).toBe(false);
    expect(holdsSlot({ ...look, state: 'done', waiting: { background: 1, scheduled: 1 }, ciWaits: 1 })).toBe(false);
    expect(holdsSlot({ ...look, state: 'done', waiting: { background: 2, scheduled: 0 }, ciWaits: 1 })).toBe(true);
    expect(holdsSlot({ ...look, state: 'running', ciWaits: 1 })).toBe(true);
  });

  // kamandsystem's 1:1 stopped at 16:05:56.117 with its last background task just finished, and its
  // notification's turn began 72 ms later: the slot its Stop freed had already gone to a fifth pane.
  it('holds it for a turn\'s end until the end settles', () => {
    expect(holdsSlot({ ...look, state: 'done', quietFor: 72 })).toBe(true);
    expect(holdsSlot({ ...look, state: 'done', waiting: paused, ciWaits: 1, quietFor: STOP_SETTLE_MS - 1 })).toBe(true);
    expect(holdsSlot({ ...look, state: 'done', quietFor: STOP_SETTLE_MS })).toBe(false);
  });
});

describe('capReached and nextResume', () => {
  const caps = { project: 2, total: 3 };
  const running = new Map([['/work/api', 2], ['/work/crm', 1]]);

  it('says which cap is reached, the total first, none with no caps', () => {
    expect(capReached(new Map([['/work/api', 2]]), caps, '/work/api')).toBe('2 running in api, the cap per project is 2');
    expect(capReached(new Map([['/work/api', 2]]), caps, '/work/crm')).toBeNull();
    expect(capReached(running, caps, '/work/crm')).toBe('3 running, the total cap is 3');
    expect(capReached(running, { project: null, total: null }, '/work/api')).toBeNull();
  });

  it('lets on the first resumer with room, one holding a slot anyway, or one no longer a worker', () => {
    const roomy = new Map([['/work/api', 2]]);
    const same = (resumer: Resumer) => resumer;
    expect(nextResume([{ projectPath: '/work/api', holds: false }, { projectPath: '/work/crm', holds: false }], same, roomy, caps)).toBe(1);
    expect(nextResume([{ projectPath: '/work/api', holds: true }], same, running, caps)).toBe(0);
    expect(nextResume([{ projectPath: null, holds: false }], same, running, caps)).toBe(0);
    expect(nextResume([{ projectPath: '/work/crm', holds: false }], same, running, caps)).toBe(-1);
  });
});

describe('budgetHold', () => {
  const verdict = (exitCode: 0 | 1 | 2) => () => ({ exitCode, line: `exit ${exitCode}` });
  const budget = (over: Partial<Settings['budget']>): Settings['budget'] => ({ limit: 'cap', weeklyCap: 80, dailyShare: null, ...over });

  // A fresh install's: the verdict would be 2, and its first worker past the cap would never start.
  it('never holds with no limit configured, and never reads the usage then', () => {
    const unread = () => { throw new Error('read'); };
    expect(budgetHold(budget({ weeklyCap: null }), unread)).toBeNull();
    expect(budgetHold(budget({ limit: 'none' }), unread)).toBeNull();
  });

  it('holds over the limit and on a stale reading, saying why', () => {
    expect(budgetHold(budget({}), verdict(0))).toBeNull();
    expect(budgetHold(budget({}), verdict(1))).toBe('exit 1');
    expect(budgetHold(budget({ limit: 'pace' }), verdict(2))).toBe('exit 2');
  });
});

describe('readiness', () => {
  const open = () => true;
  it('drops an entry whose card is finished, and waits on a closed project or an unfinished --after card', () => {
    expect(readiness(entry('q1', { cardId: 'a' }), open, () => board({ a: DONE }))).toEqual({ state: 'drop', why: 'card a is Done' });
    expect(readiness(entry('q1', { cardId: 'a' }), open, () => board({ a: CANCELLED })).state).toBe('drop');
    expect(readiness(entry('q1'), () => false, () => null)).toEqual({ state: 'wait', why: 'api is not open' });
    expect(readiness(entry('q1', { after: 'b' }), open, () => board())).toEqual({ state: 'wait', why: 'after "b"' });
    expect(readiness(entry('q1', { after: 'b' }), open, () => board({ b: DONE }))).toEqual(ready);
    expect(readiness(entry('q1', { cardId: 'a' }), open, () => board())).toEqual(ready);
  });

  describe('at the merge of a pull request, its card in no finished column', () => {
    const at = '2026-11-26T12:00:00.000Z';
    const minutesLater = (minutes: number) => new Date(Date.parse(at) + minutes * 60_000).toISOString();
    const merged = (id: string): Board => ({ columns: [newColumn('Ready to release', [{
      id, title: id, notes: '', priority: 'medium', parent: null, pullRequest: 12, comments: [{ body: 'Pull request #12 merged: Fix login', at }],
    }], { type: 'in progress', pullRequestMerged: true })] });

    it('starts an entry that waited for the card with --after', () => {
      expect(readiness(entry('q1', { after: 'b' }), open, () => merged('b'))).toEqual(ready);
    });

    it('waits again once the card is moved back before the column for merged ones, by its setting or by name', () => {
      const [{ cards }] = merged('b').columns;
      const boards = [
        [newColumn('Doing', cards), newColumn('Ready to release', [], { type: 'in progress', pullRequestMerged: true })],
        [newColumn('Doing', cards), newColumn('Done', [])],
      ];
      for (const columns of boards) expect(readiness(entry('q1', { after: 'b' }), open, () => ({ columns }))).toEqual({ state: 'wait', why: 'after "b"' });
      const past = [newColumn('Ready to release', [], { type: 'in progress', pullRequestMerged: true }), newColumn('Staging', cards)];
      expect(readiness(entry('q1', { after: 'b' }), open, () => ({ columns: past }))).toEqual(ready);
    });

    it('drops the card\'s own start queued before the merge, and keeps one queued since', () => {
      const queuedAt = (minutes: number) => entry('q1', { cardId: 'a', queuedAt: minutesLater(minutes) });
      expect(readiness(queuedAt(-1), open, () => merged('a')).state).toBe('drop');
      expect(readiness(queuedAt(1), open, () => merged('a'))).toEqual(ready);
    });
  });

  it('names an --after card by its title, or by its id when the board does not have it', () => {
    const titled = board();
    titled.columns = titled.columns.map((column) => ({ ...column, cards: column.cards.map((card) => (card.id === 'b' ? { ...card, title: 'Bake the bread' } : card)) }));
    expect(readiness(entry('q1', { after: 'b' }), open, () => titled)).toEqual({ state: 'wait', why: 'after "Bake the bread"' });
    expect(readiness(entry('q1', { after: 'c' }), open, () => board())).toEqual({ state: 'wait', why: 'after card c' });
  });

  it('holds a ship or a review on a board it cannot read, never dropping it', () => {
    const ship = entry('q1', { cardId: 'a', work: { kind: 'ship', title: 'A', choice: NO_CHOICE } });
    expect(readiness(ship, open, () => null)).toEqual({ state: 'wait', why: 'the board of api cannot be read' });
    // No card means no board was read: it goes on to begin, which refuses it.
    expect(readiness(entry('q1', { work: { kind: 'ship', title: 'A', choice: NO_CHOICE } }), open, () => null)).toEqual(ready);
  });

  it('does not wait on a closed project the start opens itself', () => {
    const elsewhere = entry('q1', { projectPath: '/work/crm', work: { kind: 'run', project: 'crm', prompt: 'p', card: null, worktree: false, folder: null, as: null, choice: NO_CHOICE } });
    expect(readiness(elsewhere, (path) => path === '/work/api', () => null)).toEqual(ready);
  });

  // Its main is the one told how the start went: started now, nobody would hear it.
  it('waits while the page of the main that queued it is closed', () => {
    const elsewhere = entry('q1', { projectPath: '/work/crm', work: { kind: 'run', project: 'crm', prompt: 'p', card: null, worktree: false, folder: null, as: null, choice: NO_CHOICE } });
    expect(readiness(elsewhere, (path) => path === '/work/crm', () => null)).toEqual({ state: 'wait', why: 'api is not open' });
  });

  it('drops an entry whose card was deleted, and leaves it be when the board cannot be read', () => {
    expect(readiness(entry('q1', { cardId: 'c' }), open, () => board())).toEqual({ state: 'drop', why: 'card c is not on the board' });
    expect(readiness(entry('q1', { cardId: 'c' }), open, () => null)).toEqual(ready);
  });

  // Dragged into Ship, queued, then dragged back out: not shipped from Todo twenty minutes later.
  it('drops an entry whose card left the column its move put it in', () => {
    const shipped = entry('q1', { cardId: 'a', returnTo: { from: 'Backlog', into: 'Ship' }, work: { kind: 'ship', title: 'a', choice: NO_CHOICE } });
    expect(readiness(shipped, open, () => board())).toEqual({ state: 'drop', why: 'card a left Ship' });
    expect(readiness(shipped, open, () => board({ a: 2 }))).toEqual(ready);
  });

  it('starts the run of a finished column that has an instruction', () => {
    const run = entry('q1', { cardId: 'a', returnTo: { from: 'Backlog', into: 'Done' }, work: { kind: 'column', title: 'a', column: 'Done' } });
    expect(readiness(run, open, () => board({ a: DONE }))).toEqual(ready);
  });
});

describe('nextToStart', () => {
  const free = () => null;
  const caps = (project: number | null, total: number | null = null) => ({ project, total });
  const api = (count: number) => new Map([['/work/api', count]]);

  it('starts the first ready entry, skipping one that waits', () => {
    const waits = (each: QueueEntry): Readiness => (each.id === 'q1' ? { state: 'wait', why: 'waits on card b' } : ready);
    expect(nextToStart([entry('q1'), entry('q2')], api(3), caps(4), free, waits)).toEqual({ start: entry('q2') });
    expect(nextToStart([entry('q1'), entry('q2')], api(3), caps(4), free, () => ready)).toEqual({ start: entry('q1') });
    expect(nextToStart([entry('q1')], api(3), caps(4), free, waits)).toEqual({ held: { all: null, each: new Map([['q1', 'waits on card b']]) } });
  });

  it('holds at the total cap, with no cap never, and on the budget', () => {
    expect(nextToStart([entry('q1')], api(4), caps(null, 4), free, () => ready)).toEqual({ held: { all: '4 running, the total cap is 4', gate: 'cap', each: new Map() } });
    expect(nextToStart([entry('q1')], api(9), caps(null), free, () => ready)).toEqual({ start: entry('q1') });
    expect(nextToStart([entry('q1')], api(0), caps(4), () => '81% used', () => ready)).toEqual({ held: { all: '81% used', gate: 'budget', each: new Map() } });
  });

  it('lets another project\'s entry past one whose project is at its cap', () => {
    const crm = entry('q2', { projectPath: '/work/crm' });
    expect(nextToStart([entry('q1'), crm], api(4), caps(4, 8), free, () => ready)).toEqual({ start: crm });
    expect(nextToStart([entry('q1')], api(4), caps(4, 8), free, () => ready)).toEqual({ held: { all: null, each: new Map([['q1', 'waits for a slot: 4 running in api, the cap per project is 4']]), full: new Map([['q1', '4 running in api, the cap per project is 4']]) } });
  });

  it('reads the budget only when an entry has no reason of its own', () => {
    let read = 0;
    const budget = () => { read += 1; return '81% used'; };
    const waits = (each: QueueEntry): Readiness => (each.id === 'q1' ? { state: 'wait', why: 'waits on card b' } : ready);
    expect(queueWaits([entry('q1')], api(0), caps(4), budget, waits)).toEqual({ all: null, each: new Map([['q1', 'waits on card b']]) });
    expect(read).toBe(0);
    expect(queueWaits([entry('q1'), entry('q2')], api(0), caps(4), budget, waits)).toEqual({ all: '81% used', gate: 'budget', each: new Map([['q1', 'waits on card b']]) });
  });

  it('drops a finished entry whatever the slots, and has nothing to do for an empty queue', () => {
    const finished = (each: QueueEntry): Readiness => (each.id === 'q2' ? { state: 'drop', why: 'card a is Done' } : ready);
    expect(nextToStart([entry('q1'), entry('q2')], api(4), caps(4, 4), free, finished)).toEqual({ drop: entry('q2'), why: 'card a is Done' });
    expect(nextToStart([], api(0), caps(4), free, () => ready)).toEqual({ held: NO_WAITS });
  });
});

describe('queueing', () => {
  it('refuses a card queued twice and an --after card the board does not have', () => {
    expect(queueRefusal([entry('q1', { cardId: 'a' })], entry('q2', { cardId: 'a' }), board())).toBe('card a is already queued as q1');
    expect(queueRefusal([], entry('q2', { after: 'z' }), board())).toBe('no card z on the board to wait on');
    expect(queueRefusal([entry('q1', { cardId: 'a' })], entry('q2', { cardId: 'b', after: 'a' }), board())).toBeNull();
  });

  it('puts an entry at the back, or the head with --first', () => {
    expect(placed([entry('q1')], entry('q2'), false).map((each) => each.id)).toEqual(['q1', 'q2']);
    expect(placed([entry('q1')], entry('q2'), true).map((each) => each.id)).toEqual(['q2', 'q1']);
  });

  it('puts a review behind the reviews and ahead of every ship and run, --first or not', () => {
    const review = (id: string) => entry(id, { cardId: id, work: { kind: 'review' } });
    const queued = [review('q1'), entry('q2', { cardId: 'a', work: { kind: 'ship', title: 'A', choice: NO_CHOICE } }), entry('q3')];
    expect(placed(queued, review('q4'), false).map((each) => each.id)).toEqual(['q1', 'q4', 'q2', 'q3']);
    expect(placed(queued, review('q4'), true).map((each) => each.id)).toEqual(['q4', 'q1', 'q2', 'q3']);
    expect(placed(queued, entry('q5'), true).map((each) => each.id)).toEqual(['q1', 'q5', 'q2', 'q3']);
  });

  it('names positions', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 111].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '111th']);
  });

  it('lists the queue in order, each entry with its own reason, held only for what holds them all', () => {
    const ship = entry('q7', { cardId: 'a', after: 'b', work: { kind: 'ship', title: 'Pane pool', choice: NO_CHOICE } });
    const now = Date.parse('2026-11-26T12:04:00.000Z');
    const each = new Map([['q7', 'waits on card b']]);
    expect(queueText([entry('q6'), ship], { all: '4 running, the cap is 4', each }, now).split('\n')).toEqual([
      'q6\t1st\tapi\trun fix the tests\tqueued 4 minutes ago',
      'q7\t2nd\tapi\tship a "Pane pool"\tqueued 4 minutes ago\twaits on card b',
      'held: 4 running, the cap is 4',
    ]);
    expect(queueText([ship], { all: null, each }, now).split('\n')).toEqual(['q7\t1st\tapi\tship a "Pane pool"\tqueued 4 minutes ago\twaits on card b']);
    expect(queueText([], NO_WAITS, now)).toBe('nothing queued');
  });
});

describe('a column\'s run asked for by no move', () => {
  it('is over once its card left the column', () => {
    const again = entry('q1', { cardId: 'a', work: { kind: 'column', title: 'A', column: 'Doing' } });
    expect(readiness(again, () => true, () => boardWith('Doing', 'a')).state).toBe('ready');
    expect(readiness(again, () => true, () => boardWith('Todo', 'a'))).toEqual({ state: 'drop', why: 'card a left Doing' });
  });
});

describe('startWait', () => {
  it('tells a wait for a place, in the project or in all, from any other', () => {
    const full = queueWaits([entry('q1')], new Map([['/work/api', 2]]), { project: 2, total: null }, () => null, () => ({ state: 'ready', why: '' }));
    expect(startWait(full, 'q1')).toEqual({ isForPlace: true, why: expect.stringMatching(/^2 running in api/) });
    expect(startWait({ all: '8 running', gate: 'cap', each: new Map() }, 'q1')).toEqual({ isForPlace: true, why: '8 running' });
    expect(startWait(NO_WAITS, 'q1')).toEqual({ isForPlace: true, why: '' });
    expect(startWait({ all: '62% of the 7-day usage used', gate: 'budget', each: new Map() }, 'q1')).toEqual({ isForPlace: false, why: 'the usage cap holds the queue' });
    expect(startWait({ all: 'Claude\'s usage limit is reached until 4:40pm', gate: 'budget', each: new Map() }, 'q1')).toEqual({ isForPlace: false, why: 'Claude\'s usage limit is reached until 4:40pm' });
    expect(startWait({ ...NO_WAITS, each: new Map([['q1', 'its files are not committed']]) }, 'q1')).toEqual({ isForPlace: false, why: 'its files are not committed' });
  });
});

describe('withdrawnColumn', () => {
  const SHIP = 2;
  const REVIEW = 4;
  const shipped = entry('q1', { cardId: 'a', returnTo: { from: 'Backlog', into: 'Ship' }, work: { kind: 'ship', title: 'A', choice: NO_CHOICE } });

  it('puts a card the move queued back where it came from', () => {
    expect(withdrawnColumn(shipped, board({ a: SHIP }))).toEqual({ back: 'Backlog' });
  });

  it('leaves a card moved on since, one no move queued, and one with no card', () => {
    expect(withdrawnColumn(shipped, board({ a: DONE }))).toBeNull();
    expect(withdrawnColumn({ ...shipped, returnTo: null }, board({ a: SHIP }))).toBeNull();
    expect(withdrawnColumn(entry('q2'), board())).toBeNull();
    expect(withdrawnColumn(shipped, null)).toBeNull();
  });

  it('leaves one whose column is off the board, shown there or gone, where it is', () => {
    const listed = board({ a: SHIP }).columns.filter((column) => column.name !== 'Review');
    const fromReview = { ...shipped, returnTo: { from: 'Review', into: 'Ship' } };
    for (const columns of [listed, [...listed, unlistedColumn('Review', [])]]) {
      expect(withdrawnColumn(fromReview, { columns })).toEqual({ stays: 'card a stays in Ship: Review is not on the board any more' });
    }
  });

  // A reviewed card shipped again, withdrawn: back in Review would start the review over.
  it('keeps a card out of a column whose entry starts something, saying so', () => {
    const fromReview = { ...shipped, returnTo: { from: 'Review', into: 'Ship' } };
    expect(withdrawnColumn(fromReview, board({ a: SHIP }))).toEqual({ stays: 'card a stays in Ship: back in Review would start it again' });
    expect(withdrawnColumn({ ...shipped, returnTo: { from: 'Doing', into: 'Review' } }, board({ a: REVIEW }))).toEqual({ back: 'Doing' });
  });
});

describe('a CI wait lasting only while its process runs', () => {
  it('counts only the waits whose process still runs', () => {
    expect(liveWaits([41, 42, 43], (pid) => pid !== 42)).toEqual([41, 43]);
    expect(liveWaits([41], () => false)).toEqual([]);
  });
});

describe('entryTitle', () => {
  it('names a ship by its card\'s title, a review by its card\'s id, and a run by its prompt', () => {
    expect(entryTitle(entry('q1', { cardId: 'a', work: { kind: 'ship', title: 'Bake the bread', choice: NO_CHOICE } }))).toBe('Bake the bread');
    expect(entryTitle(entry('q1', { cardId: 'a', work: { kind: 'review' } }))).toBe('review of card a');
    expect(entryTitle(entry('q1'))).toBe('fix the tests');
    const named = (name: string) => entry('q1', { work: { kind: 'run', project: null, prompt: 'fix the tests', card: null, worktree: true, folder: null, as: null, choice: NO_CHOICE, name } });
    expect(entryTitle(named('cache study'))).toBe('cache study');
    // A queue file written by hand or by an older app is read back as is: its name is cleaned to print.
    expect(entryTitle(named('cache\tstudy\u202E'))).toBe('cache study');
  });
});

describe('queuedWork', () => {
  // A queued start keeps what main chose until it starts; a file from before choices reads as none.
  it('keeps a run\'s and a ship\'s choice, and reads one written before choices as none', () => {
    const choice = { model: 'opus', effort: 'high', mode: 'plan' };
    expect(queuedWork({ kind: 'ship', title: 'A', choice })).toEqual({ kind: 'ship', title: 'A', choice });
    expect(queuedWork({ kind: 'ship', title: 'A' })).toEqual({ kind: 'ship', title: 'A', choice: NO_CHOICE });
    expect(queuedWork({ kind: 'run', project: null, prompt: 'p', card: null, worktree: false, folder: null, as: null, choice }))
      .toMatchObject({ choice });
    expect(queuedWork({ kind: 'ship', title: 'A', choice: { effort: 'huge' } })).toBeUndefined();
  });

  it('keeps a column\'s run, and reads one of no column as no entry', () => {
    const run = { kind: 'column', title: 'A', column: 'QA' };
    expect(queuedWork(run)).toEqual(run);
    expect(queuedWork({ ...run, byHand: true })).toEqual({ ...run, byHand: true });
    expect(queuedWork({ ...run, byHand: 'yes' })).toEqual(run);
    expect(queuedWork({ ...run, column: '' })).toBeUndefined();
  });

  it('keeps a run\'s --from, and reads one that is no ref as no entry', () => {
    const run = { kind: 'run', project: null, prompt: 'p', card: null, worktree: true, folder: null, as: null, choice: NO_CHOICE };
    expect(queuedWork({ ...run, from: 'fix-login' })).toMatchObject({ from: 'fix-login' });
    expect(queuedWork(run)).not.toHaveProperty('from');
    expect(queuedWork({ ...run, from: '' })).toBeUndefined();
  });

  it('keeps the agent that asked for a run, and drops an entry whose asker does not read', () => {
    const run = { kind: 'run', project: null, prompt: 'p', card: null, worktree: true, folder: null, as: 'agent', choice: NO_CHOICE };
    expect(queuedWork({ ...run, asker: { session: 's1', place: 3 } })).toMatchObject({ as: 'agent', asker: { session: 's1', place: 3 } });
    expect(queuedWork(run)).not.toHaveProperty('asker');
    expect(queuedWork({ ...run, asker: 's1' })).toBeUndefined();
  });

  it('keeps a run\'s --name, which pane queue lists it by', () => {
    const run = { kind: 'run', project: null, prompt: 'research the cache', card: null, worktree: false, folder: null, as: null, choice: NO_CHOICE };
    expect(queuedWork({ ...run, name: 'cache study' })).toMatchObject({ name: 'cache study' });
    expect(queuedWork(run)).not.toHaveProperty('name');
    expect(queuedWork({ ...run, name: 3 })).toBeUndefined();
  });
});
