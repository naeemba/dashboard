import { describe, expect, it, vi } from 'vitest';
import { NO_CHOICE } from '../../../shared/workers/worker-choice';
import type { Refused } from '../../../shared/app/bridge';
import { addCard, BACKLOG_COLUMN, emptyBoard, newColumn, type Board } from '../../../shared/board/board';
import { boardWith } from '../../../shared/board/test-board';
import type { QueueEntry } from '../../workers/pane-pool';
import type { SavedQueue } from '../../workers/pane-queue-store';
import { HELD_NEXT, panePool, QUEUED_NEXT, type PaneQueuePorts } from './queue';
import { needless } from '../action';
import type { FrictionDraft } from '../../../shared/friction/friction-entry';
import { noticeText, wakesMain } from '../../messages/notice';
import { limitHoldText } from '../../workers/usage-limit';
import { off } from '../../../shared/testing/features-off';

vi.mock('../../../shared/features/is-feature-on', () => import('../../../shared/testing/features-off'));

// A total cap of `total`, no cap per project.
const total = (cap: number) => () => ({ project: null, total: cap });

// The card a, in a column of this name.
function cardIn(name: string): Board {
  const { columns } = boardWith(BACKLOG_COLUMN, 'a');
  return { columns: columns.map((column) => (column.name === BACKLOG_COLUMN ? { ...column, name } : column)) };
}

// One open project, api, with `running` workers holding slots under a total cap of 2. A start settles
// when the test says: `finish(id)` resolves the start of that queue id.
function pool(over: Partial<Omit<PaneQueuePorts, 'pool'>> = {}, saved: SavedQueue = { next: 1, entries: [] }) {
  const counts = { running: 0, unreadable: false };
  const told: string[] = [];
  const moves: string[] = [];
  const gone: string[] = [];
  const begun: string[] = [];
  const saves: SavedQueue[] = [];
  const pending = new Map<string, (result: { output: string } | Refused) => void>();
  const friction: FrictionDraft[] = [];
  const board = boardWith(BACKLOG_COLUMN, 'a');
  const actions = panePool(saved, {
    save: (each) => { saves.push(structuredClone(each)); },
    running: () => new Map([['/work/api', counts.running]]),
    cap: total(2),
    worker: () => null,
    holds: () => false,
    alive: () => true,
    budget: () => null,
    open: () => true,
    board: () => board,
    drainBoard: () => (counts.unreadable ? null : board),
    begin: (entry: QueueEntry) => new Promise((resolve) => { begun.push(entry.id); pending.set(entry.id, resolve); }),
    friction: (draft) => { friction.push(draft); },
    status: () => undefined,
    runHeld: () => null,
    look: () => undefined,
    tell: (dispatcherPath, notice) => { told.push(`${dispatcherPath}: ${noticeText(notice)}${wakesMain(notice) ? '' : ' (held)'}`); },
    now: () => Date.parse('2026-11-26T12:00:00.000Z'),
    // card.move refuses while any card file does not parse, as move.ts does.
    move: async (_projectPath, cardId, column) => {
      if (counts.unreadable) return { refused: 'board files do not parse, nothing was written' };
      moves.push(`${cardId} ${column}`);
      return { output: '' };
    },
    gone: (entry) => { gone.push(entry.id); },
    ...over,
  });
  const finish = async (id: string, result: { output: string } | Refused = { output: `started ${id}` }) => {
    pending.get(id)?.(result);
    // The settle's own then, and the drain it runs.
    await new Promise((resolve) => setImmediate(resolve));
  };
  const start = (over: Record<string, unknown> = {}) => actions.start.call({
    dispatcherPath: '/work/api', projectPath: '/work/api', cardId: null, after: null, first: false,
    work: { kind: 'run', project: null, prompt: 'fix it', card: null, worktree: false, folder: null, as: null, choice: NO_CHOICE }, ...over,
  });
  return { actions, counts, told, begun, saves, finish, start, board, moves, gone, friction };
}

// Card a's run queued as q1 for QA, since renamed Test: the next board read is the first to hear it.
async function renamedUnheard() {
  let isRenamed = false;
  const read = () => {
    if (isRenamed) made.actions.columnRenamed('/work/api', { from: 'QA', to: 'Test' });
    return cardIn(isRenamed ? 'Test' : 'QA');
  };
  const made = pool({ cap: total(0), board: read, drainBoard: read });
  made.actions.ready();
  await made.start({ cardId: 'a', returnTo: { from: 'Todo', into: 'QA' }, work: { kind: 'column', title: 'A', column: 'QA' } });
  isRenamed = true;
  return made;
}

describe('pane.start', () => {
  // card.review by hand on a card still in Doing: its follow's move into Review asks for the review
  // again from inside the start holding its slot, which goes on in place rather than refusing itself.
  it('lets a review asked for again inside its own start go on in place', async () => {
    const begun: string[] = [];
    const made = pool({
      begin: (entry: QueueEntry) => {
        begun.push(entry.id);
        if (begun.length === 1) return made.start({ cardId: 'a', work: { kind: 'review' } });
        return Promise.resolve({ output: 'review started' });
      },
    });
    made.actions.ready();
    await expect(made.start({ cardId: 'a', work: { kind: 'review' } })).resolves.toEqual({ output: 'review started' });
    expect(begun).toEqual(['q1', 'q2']);
    expect(made.told).toEqual([]);
  });

  // `pane start --after 3a1ee233` was told there was no card to wait on.
  it('makes a short --after whole against the project\'s board, refusing one two cards start', async () => {
    // Titles differ from ids, so a match on titles instead of ids fails this test.
    const cards = [['card', 'Card'], ['cart', 'Cart'], ['zeta', 'Zeta']] as const;
    const board = cards.reduce((each, [id, title]) => addCard(each, { column: 0, card: 0 }, id, title).board, emptyBoard());
    const { actions, start } = pool({ board: () => board, drainBoard: () => board });
    actions.ready();
    await expect(start({ after: 'ze' })).resolves.toEqual({ output: `queued q1, 1st: after "Zeta"\n${QUEUED_NEXT}` });
    await expect(start({ after: 'car' })).resolves.toMatchObject({ refused: expect.stringContaining('more than one') });
  });

  // A ship and a review come here by no command, which would have refused them.
  it('keeps a queued start waiting while its workers are turned off, and starts it once they are on', async () => {
    const { actions, start, begun, counts } = pool();
    actions.ready();
    counts.running = 2;
    await start();
    counts.running = 0;
    off.add('workers');
    actions.drain();
    expect(begun).toEqual([]);
    off.clear();
    actions.drain();
    expect(begun).toHaveLength(1);
  });

  it('refuses every start in a project with its workers turned off', async () => {
    const { actions, start, begun } = pool();
    actions.ready();
    off.add('workers');
    const refused = 'the workers are turned off for this project';
    await expect(start()).resolves.toEqual({ refused });
    expect(await actions.hold('/work/api', () => Promise.resolve('ran'))).toBe(refused);
    expect(begun).toEqual([]);
  });

  it('queues everything until the restored panes are counted', async () => {
    const { actions, start, begun } = pool();
    await expect(start()).resolves.toEqual({ output: `queued q1, 1st: the panes a restart brings back are not all back yet\n${QUEUED_NEXT}` });
    actions.ready();
    expect(begun).toEqual(['q1']);
  });

  it('starts at once under the cap and answers what the start answers, telling its main nothing', async () => {
    const { actions, start, finish, told } = pool();
    actions.ready();
    const answer = start();
    await finish('q1');
    await expect(answer).resolves.toEqual({ output: 'started q1' });
    expect(told).toEqual([]);
  });

  // The slot is taken before the start's first await: a ship's worktree takes minutes before its agent
  // is in a pane to count.
  it('holds a slot for each start under way, queues past the cap and starts the next when one settles', async () => {
    const { actions, start, finish, told, begun, counts, saves } = pool();
    actions.ready();
    void start();
    void start();
    await expect(start({ first: false })).resolves.toEqual({ output: `queued q3, 1st: 2 running, the total cap is 2\n${QUEUED_NEXT}` });
    expect(begun).toEqual(['q1', 'q2']);
    expect(saves.at(-1)?.entries.map((each) => each.id)).toEqual(['q3']);
    // q1's agent is in its pane now, still holding the slot its start held.
    counts.running = 1;
    await finish('q1');
    expect(begun).toEqual(['q1', 'q2']);
    counts.running = 0;
    await finish('q2', { refused: 'card a has no worktree' });
    expect(begun).toEqual(['q1', 'q2', 'q3']);
    await finish('q3');
    expect(told).toEqual(['/work/api: q3 started: started q3 (held)']);
    expect(saves.at(-1)).toEqual({ next: 4, entries: [] });
  });

  it('puts --first at the head of the queue', async () => {
    const { actions, start } = pool({ cap: total(0) });
    actions.ready();
    await start();
    await expect(start({ first: true })).resolves.toEqual({ output: `queued q2, 1st: 0 running, the total cap is 0\n${QUEUED_NEXT}` });
    const listed = await actions.queue.call({});
    expect('output' in listed && listed.output.split('\n').map((line) => line.split('\t')[0])).toEqual(['q2', 'q1', 'held: 0 running, the total cap is 0']);
  });

  it('starts a review queued behind other work before it, and says it is next', async () => {
    const { actions, start, finish, begun } = pool({ cap: total(1) });
    actions.ready();
    void start();
    await start();
    await start();
    await expect(start({ cardId: 'a', work: { kind: 'review' } })).resolves.toEqual({ output: `queued q4, 1st: 1 running, the total cap is 1\n${QUEUED_NEXT}` });
    await finish('q1');
    expect(begun).toEqual(['q1', 'q4']);
  });

  // A file written while reviews queued behind ships, as 25 ships did on 2026-11-29.
  it('starts a saved queue\'s reviews ahead of its ships and runs', async () => {
    const run = { id: 'q1', dispatcherPath: '/work/api', projectPath: '/work/api', cardId: null, after: null, returnTo: null, queuedAt: '2026-11-26T12:00:00.000Z', work: { kind: 'run' as const, project: null, prompt: 'fix it', card: null, worktree: false, folder: null, as: null, choice: NO_CHOICE } };
    const { actions, begun } = pool({ cap: total(1) }, { next: 3, entries: [run, { ...run, id: 'q2', cardId: 'a', work: { kind: 'review' } }] });
    expect(['a', 'b'].map((cardId) => actions.reviewQueued(cardId))).toEqual([true, false]);
    actions.ready();
    actions.drain();
    expect(begun).toEqual(['q2']);
  });

  it('tells a queued start\'s main when it did not start, and refuses a card queued twice', async () => {
    const { actions, start, finish, told, friction } = pool({ cap: total(1) });
    actions.ready();
    void start();
    await start({ cardId: 'a', work: { kind: 'ship', title: 'A' } });
    await expect(start({ cardId: 'a', work: { kind: 'review' } })).resolves.toEqual({ refused: 'card a is already queued as q2' });
    await finish('q1');
    await finish('q2', { refused: 'commit or stash them first' });
    expect(told).toEqual(['/work/api: q2 did not start: commit or stash them first']);
    // The failed start is in the friction log, the one that started is not.
    expect(friction).toEqual([{
      kind: 'start-failed', text: 'commit or stash them first', command: 'ship q2', project: '/work/api', card: 'a', cardTitle: 'A',
    }]);
  });

  it('tells main of a start no longer needed, and leaves it out of the friction log', async () => {
    const { actions, start, finish, told, friction } = pool({ cap: total(1) });
    actions.ready();
    void start();
    await start({ cardId: 'a', work: { kind: 'review' } });
    await finish('q1');
    await finish('q2', needless('"A" is already being reviewed'));
    expect(told).toEqual(['/work/api: q2 did not start: "A" is already being reviewed']);
    expect(friction).toEqual([]);
  });

  // review-flow.ts tells main of every review start itself, so the queue does not say it twice. A
  // review that did not start is still the queue's to tell (the test above).
  it('leaves a queued review\'s start to the review to tell', async () => {
    const { actions, start, finish, told } = pool({ cap: total(1) });
    actions.ready();
    void start();
    await start({ cardId: 'a', work: { kind: 'review' } });
    await finish('q1');
    await finish('q2', { output: 'review started for "A", pull request #12' });
    expect(told).toEqual([]);
  });

  // review-flow.ts tells the project's main, so a review another page's main asked for, the
  // manager's, is still told to the one that asked.
  it('tells the main that asked for a queued review in another project of its start', async () => {
    const { actions, start, finish, told } = pool({ cap: total(1) });
    actions.ready();
    void start();
    await start({ dispatcherPath: '/manager', cardId: 'a', work: { kind: 'review' } });
    await finish('q1');
    await finish('q2', { output: 'review started for "A", pull request #12' });
    expect(told).toEqual(['/manager: q2 started: review started for "A", pull request #12 (held)']);
  });

  it('drops a card finished while it waited, and tells its main', async () => {
    const { actions, start, told, board, begun, gone } = pool({ cap: total(0) });
    actions.ready();
    await start({ cardId: 'a', work: { kind: 'ship', title: 'A' } });
    board.columns[5].cards.push(board.columns[0].cards.splice(0, 1)[0]);
    actions.drain();
    expect(told).toEqual(['/work/api: q1 dropped: card a is Done']);
    await expect(actions.queue.call({ queueId: 'q1' })).resolves.toEqual({ output: 'q1 dropped: card a is Done' });
    expect(begun).toEqual([]);
    expect(gone).toEqual(['q1']);
  });

  it('keeps a run queued for a column that was renamed, and withdraws its card to a renamed one', async () => {
    const { actions, start, begun, gone, board, moves, saves } = pool({ cap: total(0) });
    actions.ready();
    await start({ cardId: 'a', returnTo: { from: 'Todo', into: BACKLOG_COLUMN }, work: { kind: 'column', title: 'A', column: BACKLOG_COLUMN } });
    board.columns[0].name = 'Ideas';
    board.columns[1].name = 'Next';
    actions.columnRenamed('/work/crm', { from: BACKLOG_COLUMN, to: 'Elsewhere' });
    actions.columnRenamed('/work/api', { from: BACKLOG_COLUMN, to: 'Ideas' });
    actions.columnRenamed('/work/api', { from: 'Todo', to: 'Next' });
    actions.drain();
    expect([begun, gone]).toEqual([[], []]);
    expect(saves.at(-1)?.entries).toMatchObject([{ returnTo: { from: 'Next', into: 'Ideas' }, work: { column: 'Ideas' } }]);
    await actions.unqueue.call({ queueId: 'q1', dispatcherPath: '/work/api' });
    expect(moves).toEqual(['a Next']);
  });

  // The drain holds the entries it is reading while its board read renames them.
  it('keeps a run queued when the drain\'s own board read is the first to hear the rename', async () => {
    const { actions, gone, saves } = await renamedUnheard();
    actions.drain();
    expect(gone).toEqual([]);
    expect(actions.entries().entries).toHaveLength(1);
    expect(saves.at(-1)?.entries).toMatchObject([{ returnTo: { into: 'Test' }, work: { column: 'Test' } }]);
  });

  it('withdraws a card home when the withdrawal\'s own board read is the first to hear the rename', async () => {
    const { actions, moves } = await renamedUnheard();
    await expect(actions.unqueue.call({ queueId: 'q1', dispatcherPath: '/work/api' })).resolves.toEqual({ output: 'withdrew q1; card a back in Todo' });
    expect(moves).toEqual(['a Todo']);
  });

  // A board sync mid-write: the drain cannot read the card, so the ship waits for it, never dropped.
  it('holds a ship while its card file does not parse, and starts it once it does', async () => {
    const { actions, start, begun, gone, counts, board } = pool();
    actions.ready();
    counts.unreadable = true;
    board.columns[2].cards.push(board.columns[0].cards.splice(0, 1)[0]);
    await start({ cardId: 'a', returnTo: { from: 'Todo', into: 'Ship' }, work: { kind: 'ship', title: 'A' } });
    expect(begun).toEqual([]);
    expect(gone).toEqual([]);
    counts.unreadable = false;
    actions.drain();
    expect(begun).toEqual(['q1']);
  });

  // A withdrawal keeps its own read of the board, so its main hears why the card stays where it is.
  it('says why a card stays when withdrawn while a card file does not parse', async () => {
    const { actions, start, counts, moves, board } = pool();
    actions.ready();
    counts.unreadable = true;
    board.columns[2].cards.push(board.columns[0].cards.splice(0, 1)[0]);
    await start({ cardId: 'a', returnTo: { from: 'Todo', into: 'Ship' }, work: { kind: 'review' } });
    await expect(actions.unqueue.call({ queueId: 'q1', dispatcherPath: '/work/api' })).resolves.toEqual({ output: 'withdrew q1; card a stays: board files do not parse, nothing was written' });
    expect(moves).toEqual([]);
  });

  it('holds a ship while a run is on its card, and never a review', async () => {
    let held: string | null = 'the run of QA on the card is not over';
    const { actions, start, begun, finish } = pool({ runHeld: () => held });
    actions.ready();
    void start({ cardId: 'a', work: { kind: 'review' } });
    await finish('q1');
    await start({ cardId: 'a', work: { kind: 'ship', title: 'A' } });
    expect(begun).toEqual(['q1']);
    held = null;
    actions.drain();
    expect(begun).toEqual(['q1', 'q2']);
  });

  it('holds a column\'s run while its worktree is not free, and starts it once it is', async () => {
    let held: string | null = 'its files are not committed';
    const { actions, start, begun } = pool({ runHeld: () => held, board: () => cardIn('QA'), drainBoard: () => cardIn('QA') });
    actions.ready();
    const qa = { cardId: 'a', work: { kind: 'column', title: 'a', column: 'QA' } };
    await expect(start(qa)).resolves.toMatchObject({ output: expect.stringContaining('its files are not committed') });
    await expect(start(qa)).resolves.toMatchObject({ needless: true });
    expect(begun).toEqual([]);
    held = null;
    actions.drain();
    expect(begun).toEqual(['q1']);
  });

  // The save has the cards read why each run waits: a reason set after it would show on them only at the next change.
  it('says the new reason a run waits by the time it saves the queue', async () => {
    const shown: unknown[] = [];
    const { actions, counts, start } = pool({
      board: () => cardIn('QA'),
      drainBoard: () => cardIn('QA'),
      runHeld: () => 'its files are not committed',
      save: () => { shown.push(actions.waiting().map(({ entry, wait }) => [entry.id, wait])); },
    });
    actions.ready();
    counts.running = 2;
    await start({ cardId: 'a', work: { kind: 'column', title: 'a', column: 'QA' } });
    expect(shown.at(-1)).toEqual([['q1', { isForPlace: true, why: '2 running, the total cap is 2' }]]);
    counts.running = 0;
    actions.drain();
    expect(shown.at(-1)).toEqual([['q1', { isForPlace: false, why: 'its files are not committed' }]]);
  });

  // Before then every run would read as one whose agent is gone.
  it('looks at the columns\' runs only once the panes a restart brings back are back', () => {
    let looks = 0;
    const { actions } = pool({ look: () => { looks += 1; } });
    actions.drain();
    expect(looks).toBe(0);
    actions.ready();
    actions.drain();
    expect(looks).toBeGreaterThan(0);
  });

  // The card was moved on while its worktree was being made for the column it left.
  it('queues a column\'s run behind another start on its card, rather than refusing it', async () => {
    let into = 'QA';
    const { actions, start, begun, finish } = pool({ board: () => cardIn(into), drainBoard: () => cardIn(into) });
    actions.ready();
    const run = (column: string) => start({ cardId: 'a', work: { kind: 'column', title: 'a', column } });
    void run('QA');
    into = 'Docs';
    await expect(run('Docs')).resolves.toMatchObject({ output: expect.stringContaining('q1 is still starting on the card') });
    await finish('q1');
    expect(begun).toEqual(['q1', 'q2']);
  });

  // Its worktree can take minutes, and an app closed on it left the card with nothing on it.
  it('keeps a column\'s run that is still starting for a restart, and no other start', async () => {
    const { actions, start, saves, finish } = pool({ board: () => cardIn('QA'), drainBoard: () => cardIn('QA') });
    actions.ready();
    void start({ cardId: 'a', work: { kind: 'column', title: 'a', column: 'QA' } });
    expect(saves.at(-1)?.entries).toMatchObject([{ id: 'q1', work: { column: 'QA' } }]);
    await finish('q1');
    expect(saves.at(-1)?.entries).toEqual([]);
    void start({ cardId: 'a', work: { kind: 'ship', title: 'a' } });
    expect(saves.at(-1)?.entries).toEqual([]);
  });

  it.each([
    ['while the panes come back after a restart', false],
    ['while it was held', true],
  ])('starts the run of the column a card moved on to, the run of the one it left queued %s', async (_when, isReady) => {
    const { cards } = boardWith(BACKLOG_COLUMN, 'a').columns[0];
    const boardIn = (column: string) => ({ columns: ['QA', 'Docs'].map((name) => newColumn(name, name === column ? cards : [])) });
    let board = boardIn('QA');
    const { actions, start, begun, told } = pool({
      board: () => board,
      drainBoard: () => board,
      runHeld: ({ work }) => (work.kind === 'column' && work.column === 'QA' ? 'its files are not committed' : null),
    });
    if (isReady) actions.ready();
    const run = (from: string, into: string) => start({ cardId: 'a', returnTo: { from, into }, work: { kind: 'column', title: 'a', column: into } });
    await run('Doing', 'QA');
    board = boardIn('Docs');
    void run('QA', 'Docs');
    actions.ready();
    expect(begun).toEqual(['q2']);
    expect(told).toEqual([expect.stringContaining('q1 dropped: card a left QA')]);
  });

  it.each([
    ['ship', 'Ship', { kind: 'ship', title: 'a', choice: NO_CHOICE }],
    ['review', 'Review', { kind: 'review' }],
  ])('queues a %s behind the run still starting for the column its card left, rather than refusing it', async (_kind, into, work) => {
    const { cards } = boardWith(BACKLOG_COLUMN, 'a').columns[0];
    const boardIn = (column: string) => ({ columns: ['QA', into].map((name) => newColumn(name, name === column ? cards : [])) });
    let board = boardIn('QA');
    const { actions, start, begun, finish } = pool({ board: () => board, drainBoard: () => board });
    actions.ready();
    void start({ cardId: 'a', returnTo: { from: 'Doing', into: 'QA' }, work: { kind: 'column', title: 'a', column: 'QA' } });
    board = boardIn(into);
    await expect(start({ cardId: 'a', returnTo: { from: 'QA', into }, work })).resolves.toMatchObject({ output: expect.stringContaining('q1 is still starting on the card') });
    await finish('q1', needless('card a is not in QA any more'));
    expect(begun).toEqual(['q1', 'q2']);
  });

  // A ship's own start moves its card to Doing, out of the Ship column it was queued for.
  it('refuses a second ship while the first is under way, its card already in Doing', async () => {
    const { cards } = boardWith(BACKLOG_COLUMN, 'a').columns[0];
    const boardIn = (column: string) => ({ columns: ['Ship', 'Doing'].map((name) => newColumn(name, name === column ? cards : [])) });
    let board = boardIn('Ship');
    const { actions, start, begun } = pool({ board: () => board, drainBoard: () => board });
    actions.ready();
    const ship = { cardId: 'a', returnTo: { from: 'Todo', into: 'Ship' }, work: { kind: 'ship', title: 'a', choice: NO_CHOICE } };
    void start(ship);
    board = boardIn('Doing');
    await expect(start({ ...ship, returnTo: null })).resolves.toEqual({ refused: 'card a is already queued as q1' });
    expect(begun).toEqual(['q1']);
  });

  it('refuses what it cannot read', async () => {
    const { actions } = pool();
    await expect(actions.start.call({ dispatcherPath: '', projectPath: '/work/api' })).resolves.toEqual({ refused: 'no project was given' });
    await expect(actions.start.call({ dispatcherPath: '/work/api', projectPath: '/work/api', cardId: 3, after: null, first: false, work: { kind: 'review' } }))
      .resolves.toEqual({ refused: 'the start was not one the app could read' });
    await expect(actions.unqueue.call({ queueId: '' })).resolves.toEqual({ refused: 'pane unqueue needs the id pane queue prints' });
    await expect(actions.start.call({ dispatcherPath: '/work/api', projectPath: '/work/api', cardId: null, after: null, first: false, work: { kind: 'sing' } }))
      .resolves.toEqual({ refused: 'the start was not one the app could read' });
  });
});

describe('the pool\'s other doors', () => {
  // Main polled `pane queue | grep q12` after a start and met exit 1 once the entry had started.
  it('says where one entry is, from queued through starting to how it left, and answers an unknown id', async () => {
    const { actions, start, finish } = pool();
    actions.ready();
    void start();
    void start();
    void start();
    void start();
    const where = async (queueId: string) => ((await actions.queue.call({ queueId })) as { output: string }).output;
    expect(await where('q3')).toBe('q3 is queued, 1st: 2 running, the total cap is 2');
    expect(await where('q1')).toBe('q1 is starting');
    await actions.unqueue.call({ queueId: 'q4', dispatcherPath: '/work/api' });
    expect(await where('q4')).toBe('q4 withdrawn');
    await finish('q1', { output: 'started a Claude screen in 0:3' });
    expect(await where('q1')).toBe('q1 started: started a Claude screen in 0:3');
    await finish('q2', { refused: 'card a has no worktree' });
    expect(await where('q2')).toBe('q2 did not start: card a has no worktree');
    expect(await where('q9')).toBe('q9 is gone: nothing was queued as it since the app started');
    await expect(actions.queue.call({ queueId: '' })).resolves.toMatchObject({ refused: expect.any(String) });
  });

  it('puts a withdrawn card back in the column its move took it from, through card.move', async () => {
    const { actions, start, moves, board, gone } = pool({ cap: total(0) });
    actions.ready();
    board.columns[2].cards.push(board.columns[0].cards.splice(0, 1)[0]);
    await start({ cardId: 'a', returnTo: { from: 'Todo', into: 'Ship' }, work: { kind: 'ship', title: 'A' } });
    await expect(actions.unqueue.call({ queueId: 'q1', dispatcherPath: '/work/api' })).resolves.toEqual({ output: 'withdrew q1; card a back in Todo' });
    expect(moves).toEqual(['a Todo']);
    expect(gone).toEqual(['q1']);
  });

  it('says so when the move back is refused, and leaves a card the move did not queue alone', async () => {
    const { actions, start, moves, board } = pool({ cap: total(0), move: async () => ({ refused: 'board files do not parse' }) });
    actions.ready();
    board.columns[2].cards.push(board.columns[0].cards.splice(0, 1)[0]);
    await start({ cardId: 'a', returnTo: { from: 'Todo', into: 'Ship' }, work: { kind: 'ship', title: 'A' } });
    await expect(actions.unqueue.call({ queueId: 'q1', dispatcherPath: '/work/api' })).resolves.toEqual({ output: 'withdrew q1; card a stays: board files do not parse' });
    await start({ cardId: 'a', work: { kind: 'ship', title: 'A' } });
    await expect(actions.unqueue.call({ queueId: 'q2', dispatcherPath: '/work/api' })).resolves.toEqual({ output: 'withdrew q2' });
    expect(moves).toEqual([]);
  });

  // Kamandsystem's queue said `held: q12039 waits on card b7455bd1`, read as the whole queue stuck
  // behind that card while the rest waited on the project's cap. Every door says each entry's own
  // reason, from queueWaits, and `held:` only for what holds them all.
  it('says why each entry waits, the same at every door, with no held line for one entry\'s reason', async () => {
    const { actions, start, counts } = pool({ cap: () => ({ project: 1, total: 3 }) });
    actions.ready();
    counts.running = 1;
    const onCard = 'after "a"';
    const forSlot = 'waits for a slot: 1 running in api, the cap per project is 1';
    await expect(start({ after: 'a' })).resolves.toEqual({ output: `queued q1, 1st: ${onCard}\n${QUEUED_NEXT}` });
    await expect(start()).resolves.toEqual({ output: `queued q2, 2nd: ${forSlot}\n${QUEUED_NEXT}` });
    const listed = await actions.queue.call({});
    expect('output' in listed && listed.output.split('\n').map((line) => line.split('\t').at(-1))).toEqual([onCard, forSlot]);
    expect(actions.entries().entries.map(({ entry, waits }) => [entry.id, waits])).toEqual([['q1', onCard], ['q2', forSlot]]);
  });

  // The popup reads the queue again only on a save: card a finishing while the cap is still full
  // starts nothing, and the popup kept saying `waits on card a`.
  it('saves the queue when an entry\'s reason changes though nothing starts, and not when it stays', async () => {
    const { actions, start, counts, board, saves } = pool({ cap: () => ({ project: 1, total: 3 }) });
    actions.ready();
    counts.running = 1;
    await start({ after: 'a' });
    const before = saves.length;
    actions.drain();
    expect(saves.length).toBe(before);
    board.columns[5].cards.push(board.columns[0].cards.splice(0, 1)[0]);
    actions.drain();
    expect(saves.length).toBe(before + 1);
    expect(actions.entries().entries.map(({ waits }) => waits)).toEqual(['waits for a slot: 1 running in api, the cap per project is 1']);
  });

  // Between a slot freeing and the drain that fills it, pane queue says nothing holds the entry.
  it('lists an entry its drain is about to start with no reason and no held line', async () => {
    const { actions, start, counts } = pool({ cap: () => ({ project: 1, total: 3 }) });
    actions.ready();
    counts.running = 1;
    await start();
    counts.running = 0;
    const listed = await actions.queue.call({});
    expect('output' in listed && listed.output).toBe('q1\t1st\tapi\trun fix it\tqueued just now');
    expect(actions.entries().entries.map(({ waits }) => waits)).toEqual([null]);
  });

  // The manager's status line says which gate holds every entry: the usage limit comes through the
  // budget's door, told apart by its words.
  it('names the gate holding every entry: the restart, the total cap, the budget or the usage limit', async () => {
    const budget = { held: null as string | null };
    const { actions, start, counts } = pool({ budget: () => budget.held });
    await start();
    expect(actions.entries().heldBy).toBe('restart');
    counts.running = 2;
    actions.ready();
    expect(actions.entries()).toMatchObject({ held: '2 running, the total cap is 2', heldBy: 'cap' });
    counts.running = 0;
    budget.held = 'over the 7-day limit';
    expect(actions.entries().heldBy).toBe('budget');
    budget.held = limitHoldText('4:40pm');
    expect(actions.entries().heldBy).toBe('limit');
    budget.held = null;
    expect(actions.entries()).toMatchObject({ held: null, heldBy: null });
  });

  it('says the budget holds or let go of the queue only to the mains of open projects', async () => {
    const budget = { held: 'over the 7-day limit' as string | null };
    const isOpen = { api: true };
    const { actions, start, told } = pool({ budget: () => budget.held, open: () => isOpen.api });
    actions.ready();
    await start();
    expect(told).toEqual([expect.stringContaining('holds the queue')]);
    isOpen.api = false;
    budget.held = null;
    actions.drain();
    expect(told).toHaveLength(1);
  });

  it('refuses to withdraw an entry already starting', async () => {
    const { actions, start } = pool();
    actions.ready();
    void start();
    await expect(actions.unqueue.call({ queueId: 'q1', dispatcherPath: '/work/api' })).resolves.toEqual({ refused: 'q1 is already starting' });
  });

  it('holds a project at its own cap while another project\'s entry goes ahead, under the total', async () => {
    const { actions, start, counts, begun } = pool({ cap: () => ({ project: 1, total: 3 }) });
    actions.ready();
    counts.running = 1;
    await expect(start()).resolves.toEqual({ output: `queued q1, 1st: waits for a slot: 1 running in api, the cap per project is 1\n${QUEUED_NEXT}` });
    void start({ projectPath: '/work/crm' });
    expect(begun).toEqual(['q2']);
    expect(actions.hold('/work/api', async () => 'ran')).toBe(`1 running in api, the cap per project is 1\n${HELD_NEXT}`);
    expect(actions.hold('/work/crm', async () => 'ran')).toBe(`1 running in crm, the cap per project is 1\n${HELD_NEXT}`);
  });

  // A `pane run` right after a restart started a fifth worker under a cap of 4, and one with the
  // weekly budget reached started while `pane start` queued.
  it('holds a start that never queues to the restart and the budget, as the queue is held', async () => {
    const budget = { held: 'over the 7-day limit' as string | null };
    const { actions } = pool({ budget: () => budget.held });
    expect(actions.hold('/work/api', async () => 'ran')).toBe(`the panes a restart brings back are not all back yet\n${HELD_NEXT}`);
    actions.ready();
    expect(actions.hold('/work/api', async () => 'ran')).toBe(`over the 7-day limit\n${HELD_NEXT}`);
    budget.held = null;
    await expect(actions.hold('/work/api', async () => 'ran')).resolves.toBe('ran');
  });

  it('says why a start that never queues is refused at the cap', async () => {
    const { actions, start } = pool({ cap: total(1) });
    actions.ready();
    void start();
    expect(actions.hold('/work/api', async () => 'ran')).toBe(`1 running, the total cap is 1\n${HELD_NEXT}`);
  });

  // A `pane run --worktree` checked the cap, then spent minutes making the worktree counted nowhere,
  // and the drain gave its slot to a queued start.
  it('holds the slot of a start that never queues until it settles', async () => {
    const { actions, start, begun } = pool({ cap: total(1) });
    actions.ready();
    let ran: (value: string) => void = () => undefined;
    const held = actions.hold('/work/api', () => new Promise<string>((resolve) => { ran = resolve; }));
    expect(typeof held).not.toBe('string');
    await expect(start()).resolves.toEqual({ output: `queued q1, 1st: 1 running, the total cap is 1\n${QUEUED_NEXT}` });
    expect(actions.hold('/work/api', async () => 'ran')).toBe(`1 running, the total cap is 1\n${HELD_NEXT}`);
    ran('ran');
    await expect(held).resolves.toBe('ran');
    expect(begun).toEqual(['q1']);
  });

  it('gives back the slot of a start that fails', async () => {
    const { actions, start, begun } = pool({ cap: total(1) });
    actions.ready();
    let failed: (error: Error) => void = () => undefined;
    const held = actions.hold('/work/api', () => new Promise<string>((_resolve, reject) => { failed = reject; }));
    await expect(start()).resolves.toEqual({ output: `queued q1, 1st: 1 running, the total cap is 1\n${QUEUED_NEXT}` });
    failed(new Error('no worktree'));
    await expect(held).rejects.toThrow('no worktree');
    expect(begun).toEqual(['q1']);
  });

  // nestedReview matched any review start of the card under way, so a second, separate start went on
  // in place and its review's swap was counted nowhere once the first start settled.
  it('counts a review that goes on in place against the cap until it settles', async () => {
    const made = pool({
      cap: total(2),
      begin: (entry: QueueEntry) => {
        made.begun.push(entry.id);
        if (entry.id === 'q1') return made.start({ cardId: 'a', work: { kind: 'review' } });
        return new Promise(() => undefined);
      },
    });
    made.actions.ready();
    void made.start({ cardId: 'a', work: { kind: 'review' } });
    expect(made.begun).toEqual(['q1', 'q2']);
    await expect(made.start()).resolves.toEqual({ output: `queued q3, 1st: 2 running, the total cap is 2\n${QUEUED_NEXT}` });
  });

  it('withdraws an entry for the main that queued it only, and lists an empty queue', async () => {
    const queued = { next: 8, entries: [{
      id: 'q7', dispatcherPath: '/work/api', projectPath: '/work/api', cardId: null, after: null, queuedAt: '2026-11-26T11:00:00.000Z',
      work: { kind: 'review' as const }, returnTo: null,
    }] };
    const { actions, saves } = pool({}, queued);
    await expect(actions.unqueue.call({ queueId: 'q7', dispatcherPath: '/work/crm' })).resolves.toEqual({ refused: 'q7 was queued by another project\'s main' });
    await expect(actions.unqueue.call({ queueId: 'q9', dispatcherPath: '/work/api' })).resolves.toEqual({ refused: 'nothing queued as q9' });
    await expect(actions.unqueue.call({ queueId: 'q7', dispatcherPath: '/work/api' })).resolves.toEqual({ output: 'withdrew q7' });
    expect(saves).toEqual([{ next: 8, entries: [] }]);
    await expect(actions.queue.call({})).resolves.toEqual({ output: 'nothing queued' });
  });

  it('withdraws any entry for you on the manager, and tells the main that queued it', async () => {
    const queued = { next: 8, entries: [{
      id: 'q7', dispatcherPath: '/work/api', projectPath: '/work/api', cardId: null, after: null, queuedAt: '2026-11-26T11:00:00.000Z',
      work: { kind: 'review' as const }, returnTo: null,
    }] };
    const { actions, told } = pool({}, queued);
    await expect(actions.unqueue.call({ queueId: 'q7', source: 'user' })).resolves.toEqual({ output: 'withdrew q7' });
    expect(told).toEqual(['/work/api: q7 withdrawn by you on the manager']);
    await expect(actions.queue.call({ queueId: 'q7' })).resolves.toEqual({ output: 'q7 withdrawn by you on the manager' });
  });
});
