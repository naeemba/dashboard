import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { WorktreeEntry } from '../../../shared/app/bridge';
import { cardById, columnNamed, moveCardById, newColumn, type Board, type Card } from '../../../shared/board/board';
import type { MoveSource } from '../../../shared/board/column-entry';
import { terminalId } from '../../../shared/panes/terminals';
import { channels } from '../../app/channels';
import { readBoard, writeBoard } from '../../board/board-store';
import type { PullRequest } from '../../board/pull-request-column';
import { FOLLOW_GAP_MS } from '../../board/pull-request-sweep';
import { git, useGitTestEnvironment } from '../../board/create-task-git-fixture';
import type { ColumnRun } from '../../columns/column-runs';
import { seenInstructions } from '../../columns/seen-instructions';
import { keptInMemory } from '../../testing/kept-state';
import { temporaryFolder } from '../../testing/temporary-folder';
import { STOP_SETTLE_MS, type QueueEntry } from '../../workers/pane-pool';
import type { QueuedStart } from '../pane/queue';
import type { WorkerStop } from '../../workers/worker-stops';
import { needless } from '../action';
import { cardActions, type CardActionsMain } from './card-actions';
import type { CardMoveInput } from './move';
import { cardResult, type CardResultPorts } from './result';

const PROJECT = '/work/api';
const card: Card = { id: 'card', title: 'Fix login', notes: '', priority: 'medium', parent: null };
const run: ColumnRun = { projectPath: PROJECT, cardId: 'card', title: 'Fix login', column: 'QA', startedAt: 1 };

const boardInQa = (goes: { pass?: string; fail?: string }): Board => ({ columns: [
  newColumn('Doing', []), newColumn('QA', [card], { type: 'in progress', instruction: '/qa', ...goes }), newColumn('Review', []),
] });

function reporting(over: Partial<CardResultPorts> = {}, start = boardInQa({ pass: 'Review', fail: 'Doing' })) {
  let board = start;
  const seen = { moves: [] as CardMoveInput[], marks: [] as string[], reported: [] as string[], told: [] as string[] };
  const ports: CardResultPorts = {
    read: () => ({ board, brokenFiles: [] }),
    board: () => board,
    write: (_projectPath, next) => { board = next; },
    move: async (input) => { seen.moves.push(input); return { output: '', ran: 'nothing', started: '' }; },
    reporting: () => run,
    reported: (_run, result) => { seen.reported.push(result); return undefined; },
    asked: () => undefined,
    failedTwice: () => undefined,
    mark: (_run, ended, reason) => { seen.marks.push(`${ended}: ${reason}`); },
    moved: () => undefined,
    tellMain: (_projectPath, text) => { seen.told.push(text); },
    ...over,
  };
  return {
    seen,
    comments: () => cardById(board, 'card')?.comments?.map((comment) => comment.body) ?? [],
    report(result: string, reason = 'the button is dead', isPrivate = false) {
      const input = cardResult.input({ projectPath: '/work/api.worktrees/fix-login', id: 'card', result, reason, private: isPrivate });
      if ('refused' in input) throw new Error(input.refused);
      return cardResult.run(ports, input);
    },
  };
}

describe('card.result', () => {
  it.each([['pass', 'passed', 'Review'], ['fail', 'failed', 'Doing']])('puts the reason of a %s on the card and moves it to the column named for it', async (result, said, column) => {
    const { report, seen, comments } = reporting();
    await expect(report(result)).resolves.toMatchObject({ output: expect.stringContaining(`The card goes to ${column}`) });
    expect(comments()).toEqual([`QA ${said}: the button is dead`]);
    expect(seen).toMatchObject({ reported: [result], marks: [], moves: [{ projectPath: PROJECT, id: 'card', column, source: 'automatic' }] });
  });

  it('leaves the card with a mark when no column, or its own, is named for the result', async () => {
    for (const goes of [{}, { fail: 'qa' }]) {
      const { report, seen, comments } = reporting({}, boardInQa(goes));
      await expect(report('fail')).resolves.toMatchObject({ output: expect.stringContaining('The card stays in QA') });
      expect(seen).toMatchObject({ moves: [], marks: ['failed: the button is dead'] });
      expect(comments()).toHaveLength(1);
    }
  });

  it('keeps the words of a private fail out of the comments, and gives them to the mark', async () => {
    const twice: string[] = [];
    const first = reporting({}, boardInQa({}));
    const second = reporting({ reported: () => 'the page is blank', failedTwice: (_run, before, reason) => { twice.push(before, reason); } });
    for (const { report, comments } of [first, second]) {
      await expect(report('fail', 'the button is dead', true)).resolves.toMatchObject({ output: expect.stringContaining('not on the card, since this session may not push: give it in your last message') });
      expect(comments()).toEqual([expect.stringMatching(/^QA failed: (?!.*(button is dead|page is blank))/)]);
    }
    expect(first.seen.marks).toEqual(['failed: the button is dead']);
    expect(twice).toEqual(['the page is blank', 'the button is dead']);
  });

  it('leaves a card where the person moved it meanwhile, with the reason on it', async () => {
    const board = boardInQa({ pass: 'Review', fail: 'Doing' });
    const { report, seen, comments } = reporting({}, moveCardById(board, 'card', columnNamed(board, 'Doing'))!);
    await expect(report('pass')).resolves.toHaveProperty('output');
    expect(seen).toMatchObject({ moves: [], marks: [] });
    expect(comments()).toHaveLength(1);
  });

  it('moves no card whose run the person left to finish, though it is back in the column, and marks it', async () => {
    const { report, seen, comments } = reporting({ reporting: () => ({ ...run, isLeft: true }) });
    await expect(report('pass')).resolves.toMatchObject({ output: expect.stringContaining('so it stays where it is') });
    expect(seen).toMatchObject({ moves: [], marks: ['passed: the button is dead'] });
    expect(comments()).toHaveLength(1);
  });

  it('takes a card that sits elsewhere for its run where the run\'s own column says', async () => {
    const board = (goes: { pass?: string }) => moveCardById(boardInQa(goes), 'card', 0)!;
    const sits = { reporting: () => ({ ...run, sitsIn: 'Doing' }) };
    for (const pass of ['Review', 'Doing']) {
      const { report, seen } = reporting(sits, board({ pass }));
      await report('pass');
      expect(seen).toMatchObject({ marks: [], moves: [{ column: pass, from: 'QA' }] });
    }
    const nowhere = reporting(sits, board({}));
    await nowhere.report('pass');
    expect(nowhere.seen).toMatchObject({ moves: [], marks: ['passed: the button is dead'] });
    const left = reporting({ reporting: () => ({ ...run, sitsIn: 'Doing', isLeft: true }) }, board({ pass: 'Review' }));
    await left.report('pass');
    expect(left.seen).toMatchObject({ moves: [], marks: [] });
  });

  it('leaves a sitting card where another app moved it, with the reason on it, and tells main', async () => {
    // Nobody told this app of the move, so the run still says that the card sits in Doing.
    const moved = moveCardById(boardInQa({ pass: 'Doing' }), 'card', 2)!;
    const { report, seen, comments } = reporting({ reporting: () => ({ ...run, sitsIn: 'Doing' }) }, moved);
    await expect(report('pass')).resolves.toMatchObject({ output: expect.stringContaining('so it stays where it is') });
    expect(seen).toMatchObject({ moves: [], marks: [], told: [expect.stringMatching(/"Fix login" passed QA, and that moved nothing.*moved to Review/)] });
    expect(comments()).toEqual(['QA passed: the button is dead']);
  });

  it('says nothing to main of a sitting card that was moved to where its result sends it', async () => {
    const moved = moveCardById(boardInQa({ pass: 'Review' }), 'card', 2)!;
    const { report, seen, comments } = reporting({ reporting: () => ({ ...run, sitsIn: 'Doing' }) }, moved);
    await report('pass');
    expect(seen).toMatchObject({ moves: [], marks: [], told: [] });
    expect(comments()).toEqual(['QA passed: the button is dead']);
  });

  it('does not say that a card stays in a column that is off the board', async () => {
    const renamed: Board = { columns: [newColumn('Doing', [card]), newColumn('Checks', [])] };
    const { report } = reporting({ reporting: () => ({ ...run, sitsIn: 'Doing' }) }, renamed);
    await expect(report('fail')).resolves.toMatchObject({ output: expect.stringContaining('QA is not on the board any more, so the card stays where it is') });
  });

  it('tells main what the next column refused, and nothing of a start no longer needed', async () => {
    const refused = reporting({ move: async () => ({ refused: 'no pane is free' }) });
    await expect(refused.report('pass')).resolves.toHaveProperty('output');
    expect(refused.seen.told).toEqual(['"Fix login" passed QA: no pane is free']);
    const unneeded = reporting({ move: async () => needless('already queued') });
    await unneeded.report('pass');
    expect(unneeded.seen.told).toEqual([]);
  });

  it('counts the card as moved by its result when only what the next column starts was refused', async () => {
    const moved: string[] = [];
    const over = { moved: (_projectPath: string, id: string) => { moved.push(id); } };
    await reporting({ ...over, move: async () => ({ refused: 'the board has a broken file' }) }).report('pass');
    expect(moved).toEqual([]);
    const board = boardInQa({ pass: 'Review' });
    const reads = [board, moveCardById(board, 'card', columnNamed(board, 'Review'))!];
    await reporting({ ...over, move: async () => ({ refused: 'no pane is free' }), read: () => ({ board: reads.shift()!, brokenFiles: [] }) }).report('pass');
    expect(moved).toEqual(['card']);
  });

  it('writes nothing without a run on the card, or on a board that does not parse', async () => {
    const board = boardInQa({});
    for (const over of [
      { reporting: () => ({ refused: 'no run is on card card' }) },
      { read: () => ({ board, brokenFiles: ['/work/api/.dashboard/board/cards/x.json'] }) },
    ]) {
      const { report, seen, comments } = reporting(over, board);
      await expect(report('pass')).resolves.toHaveProperty('refused');
      expect(seen).toEqual({ moves: [], marks: [], reported: [], told: [] });
      expect(comments()).toEqual([]);
    }
  });

  it('takes only pass, fail or question, with a reason', () => {
    const input = (result: string, reason: string) => cardResult.input({ projectPath: PROJECT, id: 'card', result, reason });
    expect(input('question', 'which one?')).toMatchObject({ result: 'question', reason: 'which one?' });
    expect(input('maybe', 'which one?')).toHaveProperty('refused');
    expect(input('question', ' ')).toHaveProperty('refused');
    expect(input('pass', '')).toHaveProperty('refused');
    expect(input('pass', ' ')).toHaveProperty('refused');
  });
});

// The results, the moves and the runs together, as the app has them: what one run leaves decides about the next.
describe('card.result as card-actions.ts wires it', () => {
  useGitTestEnvironment();
  beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); });
  afterEach(() => { vi.useRealTimers(); });

  // A card in Doing, beside a QA that passes to Review and fails to Doing. A start puts an agent in pane 1.
  function qaProject(start = moveCardById(boardInQa({ pass: 'Review', fail: 'Doing' }), 'card', 0)!) {
    const projectPath = temporaryFolder('dashboard-card-result-');
    const worktreePath = temporaryFolder('dashboard-card-result-worktree-');
    for (const folder of [projectPath, worktreePath]) git(folder, 'init', '--quiet');
    // A run's prompt names the base branch.
    git(projectPath, 'symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/main');
    writeBoard(projectPath, start);
    const keptSeen = keptInMemory();
    seenInstructions(keptSeen).add(projectPath, '/qa');
    const seen = { prompts: [] as string[], asked: [] as string[], released: [] as string[], forgeAsks: 0, removed: [] as string[], logged: [] as string[] };
    let queued: QueuedStart[] = [];
    const agents = new Set<string>();
    let worktrees: WorktreeEntry[] = [];
    let stop: WorkerStop | undefined;
    let isInTurn = false;
    let closeFailure: string | undefined;
    let drainFailure: string | undefined;
    let pull: PullRequest | null = null;
    const made = cardActions({
      table: channels(), slotOf: () => 0, tellMain: () => undefined,
      pullRequestOf: async () => { seen.forgeAsks++; return pull; },
      shellLivesIn: async () => false,
      removeWorktree: async (worktreePath: string) => { seen.removed.push(worktreePath); return { ok: true, message: '', dirty: [] }; },
      log: ({ message }: { message: string }) => {
        if (closeFailure === undefined) throw new Error(message);
        seen.logged.push(message);
      },
      boardSync: { sync: async () => undefined },
      boardLog: { wrote: (_projectPath: string, _next: Board, write: () => void) => { write(); } },
      worktrees: () => worktrees,
      recordWorktree: (entry: WorktreeEntry) => { worktrees = [entry]; return entry; },
      dropDeadWorktrees: () => undefined,
      agentWorksIn: () => isInTurn,
      pausedOn: () => null,
      worktreeHeld: () => undefined,
      workerAgent: () => null,
      queue: (_projectPath: string, start: () => Promise<unknown>) => start(),
      attachPane: async (entry: WorktreeEntry, _slot: number, prompt: string) => {
        seen.prompts.push(prompt);
        worktrees = [{ ...entry, pane: 1 }];
        agents.add(terminalId(0, 1));
        stop = undefined;
        isInTurn = true;
        return { ok: true, entry, pane: terminalId(0, 1) };
      },
      // The pool with a slot free: a start nothing holds begins at once.
      startWork: async (start: QueueEntry) => (made.pool.runHeld(start) === null ? made.pool.beginCard(start, start.work as Parameters<typeof made.pool.beginCard>[1]) : { output: 'queued' }),
      columns: {
        kept: keptInMemory(), keptSeen, keptCounts: keptInMemory(), keptMoves: keptInMemory(), marked: () => undefined, sandboxRefusal: async () => null,
        agentIn: (pane: string) => agents.has(pane),
        makeWorktree: async () => ({ output: '', branch: 'fix-login', worktreePath }),
        workers: () => ({
          stopOf: () => stop,
          ask: (_pane: string, text: string) => { seen.asked.push(text); },
          release: async (pane: string) => {
            // Closing takes a moment, so a run begun after it is later than the merge that ended this one.
            vi.advanceTimersByTime(1);
            agents.delete(pane);
            isInTurn = false;
            drainFailure = closeFailure;
            seen.released.push(pane);
            return { output: '' };
          },
          pool: {
            drain: () => {
              const failure = drainFailure;
              drainFailure = undefined;
              if (failure !== undefined) throw new Error(failure);
            },
            waiting: () => queued,
          },
        }),
      },
    } as unknown as CardActionsMain);
    const action = (name: string) => made.actions.find((each) => each.name === name)!;
    const board = () => readBoard(projectPath, false).board;
    const look = async () => {
      made.pool.look();
      await new Promise((resolve) => { setImmediate(resolve); });
    };
    const enter = async (source: MoveSource) => { await action('card.move').call({ projectPath, id: 'card', column: 'QA', from: 'Doing', source }); };
    return {
      seen,
      column: () => board().columns.find(({ cards }) => cards.length > 0)?.name,
      comments: () => cardById(board(), 'card')?.comments?.map((comment) => comment.body) ?? [],
      async pullRequestIs(state: PullRequest['state']) {
        pull = { number: 12, state, title: 'Fix the login race', url: 'https://github.com/o/r/pull/12' };
        vi.advanceTimersByTime(FOLLOW_GAP_MS);
        await made.pullRequests.check(projectPath);
      },
      // As another app on the board writes it, pulled in from git.
      async othersWrite(fields: Partial<Card>) {
        const { columns } = board();
        writeBoard(projectPath, { columns: columns.map((column) => ({ ...column, cards: column.cards.map((each) => ({ ...each, ...fields })) })) });
        await made.pullRequests.check(projectPath);
        await look();
      },
      // The look at the queue after a pane closes throws, once for each pane.
      closingFails: (message: string) => { closeFailure = message; },
      sweepWorktrees: () => made.finishedWorktrees.run(),
      qaQueued(isQueued: boolean) {
        const entry = { id: 'q1', projectPath, cardId: 'card', work: { kind: 'column', title: 'Fix login', column: 'QA' } };
        queued = isQueued ? [{ entry, wait: { isForPlace: true, why: '' } } as QueuedStart] : [];
      },
      personMovesTo(column: string) {
        writeBoard(projectPath, moveCardById(board(), 'card', columnNamed(board(), column))!);
        made.personMoved('card');
      },
      mark: () => made.runsShown(projectPath, board()).runs.card,
      isOnRun: () => made.runsShown(projectPath, board()).underWay.card !== undefined,
      // As a pull request or the run of another column moves it.
      appMovesToQa: () => enter('automatic'),
      // The screen has saved its own move before it asks (project-files-ipc.ts).
      personMovesToQa: () => {
        made.personMoved('card');
        return enter('user');
      },
      report: async (result: string, reason: string) => {
        await expect(action('card.result').call({ projectPath, id: 'card', result, reason })).resolves.toHaveProperty('output');
      },
      async personAnswers() {
        made.pool.personTyped(terminalId(0, 1));
        stop = undefined;
        isInTurn = true;
        await look();
      },
      async turnEnds(byUser = false) {
        vi.advanceTimersByTime(1);
        stop = { state: 'done', since: Date.now(), byUser };
        isInTurn = false;
        vi.advanceTimersByTime(STOP_SETTLE_MS);
        await look();
      },
      async agentDies() {
        agents.clear();
        isInTurn = false;
        await look();
      },
    };
  }

  type Project = ReturnType<typeof qaProject>;
  async function runEnds(project: Project, result: string, reason: string) {
    await project.report(result, reason);
    await project.turnEnds();
  }
  // Six runs of QA, one of them failed and the last still going.
  async function sixthRun(project: Project) {
    await project.appMovesToQa();
    await runEnds(project, 'fail', 'the button is dead');
    for (let run = 2; run < 6; run++) {
      await project.appMovesToQa();
      await project.agentDies();
    }
    await project.appMovesToQa();
    expect(project.seen.prompts).toHaveLength(6);
  }

  // QA works in Doing, whose own instruction is another.
  const doingSits = (goes: { pass?: string; fail?: string }): Board => ({ columns: [
    newColumn('Todo', [card]), newColumn('Doing', [], { type: 'in progress', instruction: '/build' }),
    newColumn('QA', [], { type: 'in progress', instruction: '/qa', working: 'Doing', ...goes }), newColumn('Review', []),
  ] });

  it('has the card sit in Doing without running that, and puts it back when the run moves it nowhere', async () => {
    const project = qaProject(doingSits({ pass: 'Review' }));
    await project.appMovesToQa();
    expect(project.column()).toBe('Doing');
    expect(project.seen.prompts).toEqual([expect.stringMatching(/^\/qa\n/)]);
    await runEnds(project, 'fail', 'the button is dead');
    expect(project.column()).toBe('QA');
    expect(project.mark()).toMatchObject({ column: 'QA', ended: 'failed' });
    expect(project.seen).toMatchObject({ prompts: { length: 1 }, released: [terminalId(0, 1)] });
  });

  it('moves the sitting card to the column of its result, and runs Doing when that is the one', async () => {
    const passed = qaProject(doingSits({ pass: 'Review' }));
    await passed.appMovesToQa();
    await runEnds(passed, 'pass', 'it works');
    expect(passed.column()).toBe('Review');
    const failed = qaProject(doingSits({ fail: 'Doing' }));
    await failed.appMovesToQa();
    await runEnds(failed, 'fail', 'the button is dead');
    expect(failed.column()).toBe('Doing');
    // Doing's instruction is one nobody has read, so its run says so rather than starting.
    expect(failed.mark()).toMatchObject({ column: 'Doing', ended: 'instruction to read' });
  });

  it('leaves the card and its agent in place on a question, shows it, and moves the card on what the same agent reports once answered', async () => {
    const project = qaProject();
    await project.appMovesToQa();
    expect(project.seen.prompts[0]).toContain('result card question');
    await runEnds(project, 'question', 'Which login page?');
    expect(project.column()).toBe('QA');
    expect(project.mark()).toMatchObject({ column: 'QA', reason: expect.stringContaining('Which login page?') });
    expect(project.seen).toMatchObject({ prompts: { length: 1 }, asked: [], released: [] });
    await project.personAnswers();
    await runEnds(project, 'pass', 'it works');
    expect(project.column()).toBe('Review');
    expect(project.seen).toMatchObject({ prompts: { length: 1 }, asked: [], released: [terminalId(0, 1)] });
  });

  it('asks an agent for its result when it stops without one after the person answered its question', async () => {
    const project = qaProject();
    await project.appMovesToQa();
    await runEnds(project, 'question', 'Which login page?');
    await project.personAnswers();
    await project.turnEnds(true);
    expect(project.seen).toMatchObject({ asked: [expect.stringContaining('result card pass')], released: [] });
  });

  it('asks the person instead of moving the card on its second fail in a column, with both reasons', async () => {
    const project = qaProject();
    await project.appMovesToQa();
    await runEnds(project, 'fail', 'the button is dead');
    expect(project.column()).toBe('Doing');
    await project.appMovesToQa();
    await runEnds(project, 'fail', 'the page is blank');
    expect(project.column()).toBe('QA');
    expect(project.mark()).toMatchObject({ column: 'QA', reason: expect.stringMatching(/the button is dead[^]*the page is blank/) });
  });

  it('asks the person before the seventh run in a column', async () => {
    const project = qaProject();
    await sixthRun(project);
    await project.agentDies();
    const before = project.mark();
    await project.appMovesToQa();
    expect(project.seen.prompts).toHaveLength(6);
    expect(project.column()).toBe('QA');
    expect(project.mark()).toMatchObject({ column: 'QA' });
    expect(project.mark()?.ended).not.toBe(before?.ended);
  });

  it('counts a pass as a run, so two columns that pass a card back and forth stop at the seventh', async () => {
    const project = qaProject();
    for (let run = 1; run <= 6; run++) {
      await project.appMovesToQa();
      await runEnds(project, 'pass', 'it works');
      expect(project.column()).toBe('Review');
    }
    await project.appMovesToQa();
    expect(project.seen.prompts).toHaveLength(6);
    expect(project.column()).toBe('QA');
    expect(project.mark()).toMatchObject({ column: 'QA', ended: 'too many runs' });
  });

  it('moves the card on a fail after a pass in the column, which clears the fail before it', async () => {
    const project = qaProject();
    for (const [result, column] of [['fail', 'Doing'], ['pass', 'Review'], ['fail', 'Doing']]) {
      await project.appMovesToQa();
      await runEnds(project, result, 'what it saw');
      expect(project.column()).toBe(column);
    }
  });

  it('starts both counts again after the person moved the card', async () => {
    const project = qaProject();
    await sixthRun(project);
    await project.agentDies();
    await project.personMovesToQa();
    expect(project.seen.prompts).toHaveLength(7);
    await runEnds(project, 'fail', 'the page is blank');
    expect(project.column()).toBe('Doing');
  });

  describe('with the card\'s pull request', () => {
    const followed = (goes: { pass?: string }): Board => ({ columns: [
      newColumn('Doing', [card]),
      newColumn('QA', [], { type: 'in progress', instruction: '/qa', ...goes }),
      newColumn('Accepted', []),
      newColumn('Checking', [], { type: 'in progress', pullRequestOpened: true }),
      newColumn('Ready to release', [], { type: 'in progress', pullRequestMerged: true }),
    ] });

    it('lets the result\'s move be the only one when the pull request opened during the run', async () => {
      const project = qaProject(followed({ pass: 'Accepted' }));
      await project.appMovesToQa();
      await project.pullRequestIs('OPEN');
      expect(project.column()).toBe('QA');
      await runEnds(project, 'pass', 'it works');
      await project.pullRequestIs('OPEN');
      expect(project.column()).toBe('Accepted');
      expect(project.comments()).toContainEqual(expect.stringMatching(/^Pull request #12 opened: /));
    });

    it('moves the card for that pull request once a run is over that moved it nowhere', async () => {
      const project = qaProject(followed({}));
      await project.appMovesToQa();
      await project.pullRequestIs('OPEN');
      await runEnds(project, 'pass', 'it works');
      expect(project.column()).toBe('QA');
      await project.pullRequestIs('OPEN');
      expect(project.column()).toBe('Checking');
    });

    it('leaves a card where the person moved it past its run, though the pull request opened during that', async () => {
      const project = qaProject(followed({ pass: 'Accepted' }));
      await project.appMovesToQa();
      await project.pullRequestIs('OPEN');
      project.personMovesTo('Doing');
      await runEnds(project, 'pass', 'it works');
      await project.pullRequestIs('OPEN');
      expect(project.column()).toBe('Doing');
    });

    it('ends the run at the merge, closing its agent in the middle of a turn, and moves the card', async () => {
      const project = qaProject(followed({ pass: 'Accepted' }));
      await project.appMovesToQa();
      await project.pullRequestIs('MERGED');
      expect(project.seen.released).toEqual([terminalId(0, 1)]);
      expect(project.isOnRun()).toBe(false);
      expect(project.column()).toBe('Ready to release');
    });

    it('starts what the merged column runs though ending the run before it failed', async () => {
      const project = qaProject({ columns: [
        newColumn('Doing', [card]),
        newColumn('QA', [], { type: 'in progress', instruction: '/qa' }),
        newColumn('Ready to release', [], { type: 'in progress', instruction: '/qa', pullRequestMerged: true }),
      ] });
      await project.appMovesToQa();
      project.closingFails('the queue is broken');
      await project.pullRequestIs('MERGED');
      expect(project.seen.logged).toEqual([expect.stringContaining('the queue is broken')]);
      expect(project.column()).toBe('Ready to release');
      expect(project.seen.prompts).toHaveLength(2);
    });

    it('ends the run at a merge another app wrote on the card', async () => {
      const project = qaProject(followed({}));
      await project.appMovesToQa();
      await project.othersWrite({ pullRequest: 12, comments: [{ body: 'Pull request #12 merged: Fix the login race', at: new Date().toISOString() }] });
      expect(project.seen).toMatchObject({ released: [terminalId(0, 1)], forgeAsks: 0 });
      expect(project.isOnRun()).toBe(false);
    });

    it('asks the forge about no card while a pull request setting cannot be read', async () => {
      const { columns } = followed({});
      const broken = qaProject({ columns: [...columns, newColumn('Released', [], { type: 'finished', pullRequestClosed: 'yes' })] });
      await broken.othersWrite({ branch: 'fix-login' });
      expect(broken.seen.forgeAsks).toBe(0);
      const sound = qaProject({ columns });
      await sound.othersWrite({ branch: 'fix-login' });
      expect(sound.seen.forgeAsks).toBe(1);
    });

    it('keeps the finished worktree sweep off a card whose run waits in the queue', async () => {
      const project = qaProject({ columns: [
        newColumn('Doing', [{ ...card, pullRequest: 12 }]), newColumn('Review', []), newColumn('QA', [], { type: 'in progress', instruction: '/qa' }), newColumn('Done', []),
      ] });
      await project.appMovesToQa();
      await project.agentDies();
      project.qaQueued(true);
      await project.sweepWorktrees();
      expect(project.seen.removed).toEqual([]);
      project.qaQueued(false);
      await project.sweepWorktrees();
      expect(project.seen.removed).toHaveLength(1);
    });
  });
});
