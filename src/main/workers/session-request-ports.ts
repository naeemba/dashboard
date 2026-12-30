import type { Project, Refused, WorktreeEntry } from '../../shared/app/bridge';
import type { LogDraft } from '../../shared/app/log-entry';
import { cardById } from '../../shared/board/board';
import { MANAGER_SLOT } from '../../shared/manager/manager';
import { paneIsBusy, programIn } from '../../shared/panes/pane-reading';
import { paneFromId, startName, terminalId } from '../../shared/panes/terminals';
import { sessionKey } from '../../shared/workers/screen-key';
import type { AgentPanes } from '../runner/agent-panes';
import type { AskingAgent } from './asking-agent';
import type { CardActions } from '../actions/card/card-actions';
import type { browserActions } from '../actions/browser/browser-actions';
import type { PaneActions } from '../actions/pane/pane-actions';
import type { worktreeActions } from '../actions/worktree/worktree-actions';
import { runProgram } from '../app/git';
import { realPath } from '../app/real-path';
import type { BoardChanges } from '../board/board-changes';
import { openPullRequests } from '../board/merge-request';
import type { registerChatSessions } from '../chat/chat-sessions';
import type { appMail } from '../messages/app-mail';
import { projectInSlot, sessionSlot } from '../manager/manager-terminals';
import { isInside } from '../panes/shell-directory';
import type { SlotPanes } from '../panes/slot-panes';
import { projectNamedInFile } from '../projects/project-named';
import { entryForCard } from '../ship/worktree-store';
import type { worktreeKeeper } from '../ship/worktree-keeper';
import { finishedCardIn } from './auto-release';
import type { PoolPorts } from './pane-pool-ports';
import { checkRunFolder, holdsWorktree } from './run-folder';
import type { SessionPorts } from './session-ports';
import { projectOfFolder } from './project-of-folder';
import { projectWorktreeRoots } from '../projects/projects-file';
import { paneCardIn } from './status-lines';
import { lastWorkflowRun, shellsOfPane } from './watchdog-readings';
import { dropHookLeft, takeHooksLeft } from './hooks-left';
import { workerStops } from './worker-stops';
import type { KeptValue } from '../records/state';

// The `session` command's ports, built from what main holds. Every decision is session-requests.ts's;
// what is handed over here is the panes and the git that only main holds. Git runs on the project's
// queue, the one ships and reviews hold. Main-process wiring, out of main.ts, which had reached its
// 600-line ceiling.
export type SessionRequestMain = {
  projects: readonly (Project | undefined)[];
  readings: Pick<SlotPanes, 'slotOfProject' | 'openPanes' | 'agentIn' | 'inTurn' | 'agentAtWorkIn' | 'directoryOf' | 'paneReadingsIn'>;
  mainsWorkers: ReadonlyMap<string, string>;
  agents: Pick<AgentPanes, 'has' | 'askerOf'>;
  workerAgent: SessionPorts['workerAgent'];
  openProject: SessionPorts['openProject'];
  pane: Pick<PaneActions, 'open' | 'dispatch' | 'close' | 'send' | 'model' | 'modelOf' | 'nameOf'>;
  worktrees: Pick<ReturnType<typeof worktreeKeeper>, 'entries' | 'takePane' | 'record'>;
  reviews: Pick<CardActions['reviews'], 'forget' | 'starting'>;
  giveCardPane(entry: WorktreeEntry, index: number): WorktreeEntry;
  sendToRenderer(channel: string, ...payload: unknown[]): void;
  prompt: SessionPorts['prompt'];
  browser: Pick<ReturnType<typeof browserActions>, 'turnEnded'>;
  chats: Pick<ReturnType<typeof registerChatSessions>, 'withdraw'>;
  mail: Pick<ReturnType<typeof appMail>, 'tell' | 'tellProject' | 'draftTo' | 'sendDraftTo' | 'reported' | 'personTyped'>;
  worktree: Pick<ReturnType<typeof worktreeActions>, 'makeThrowaway' | 'throwawayPorts'>;
  hasKeyboard: SessionPorts['hasKeyboard'];
  // Whether the pane's agent is a Claude screen's.
  screenIn(pane: string): boolean;
  boardLog: Pick<BoardChanges, 'latest'>;
  log(draft: LogDraft): void;
  pool: PoolPorts;
  // Whether the card's review waits in the pool's queue.
  reviewQueued(cardId: string): boolean;
  stallMinutes(): number;
  interrupt: SessionPorts['interrupt'];
  // The job queue's jobs a pane's agent waits on (job-queue.ts's waitingFor).
  jobsWaiting(pane: string): string[];
  // The state and the folder a restart reads each worker's last stop back from.
  stopsKept: KeptValue;
  userData: string;
  // session.report's door: a Stop hook's last message, kept on its row for Memory.
  reported: SessionPorts['reported'];
};

export function sessionRequestPorts(main: SessionRequestMain): SessionPorts {
  const { projects, readings, pane, worktrees, boardLog } = main;
  const projectIn = (slot: number): Project | undefined => projectInSlot(projects, slot);
  function agentAt(dispatcherPath: string, asker: AskingAgent): number | undefined {
    const slot = dispatcherPath === projectIn(MANAGER_SLOT)?.path ? MANAGER_SLOT : readings.slotOfProject(dispatcherPath);
    const id = terminalId(slot, asker.place);
    if (slot === -1 || !main.agents.has(id)) return undefined;
    // Its main is told by its slot, as a Claude main is, and what is told waits for the end of its turn.
    return sessionKey(id);
  }
  function paneAt(id: string): { projectPath: string; index: number } | undefined {
    const { slot, index } = paneFromId(id);
    const projectPath = projectIn(slot)?.path;
    return projectPath === undefined ? undefined : { projectPath, index };
  }
  const cardsInMaking = new Set<string>();
  // An agent in the sandbox goes nowhere that a review is about to start: the yes to that review was to
  // the branch without its work, and the review would run what it writes with the person's rights
  // (workers-decision-26).
  function reviewComing(cardId: string | null, directory: string | null): Refused | null {
    const queued = worktrees.entries().filter((entry) => main.reviewQueued(entry.cardId));
    const coming = [...main.reviews.starting(), ...queued]
      .find((review) => review.cardId === cardId || (directory !== null && isInside(directory, realPath(review.worktreePath))));
    return coming === undefined ? null : { refused: `a review of card ${coming.cardId} is about to start in ${coming.worktreePath}; start the worker once it has ended` };
  }
  return {
    agentAt,
    askerOf: main.agents.askerOf,
    workerAgent: main.workerAgent,
    agentHearing(id) {
      const [asker, dispatcherPath] = [main.agents.askerOf(id), main.mainsWorkers.get(id)];
      return asker === undefined || dispatcherPath === undefined ? undefined : agentAt(dispatcherPath, asker);
    },
    slotOf: (directory) => sessionSlot(projectOfFolder(projects.map((project) => project?.path), directory, realPath, projectWorktreeRoots), directory, realPath),
    slotOfProject: readings.slotOfProject,
    projectPath: (slot) => projectIn(slot)?.path,
    openSlots: () => [MANAGER_SLOT, ...projects.keys()].flatMap((slot) => {
      const project = projectIn(slot);
      return project === undefined ? [] : [{ slot, name: project.name }];
    }),
    findProject: projectNamedInFile,
    openProject: main.openProject,
    openPanes: readings.openPanes,
    agentIn: readings.agentIn,
    inTurn: readings.inTurn,
    busyWith(id) {
      const { slot, index } = paneFromId(id);
      const reading = readings.paneReadingsIn(slot).find((each) => each.index === index);
      return reading !== undefined && paneIsBusy(reading) ? programIn(reading) : null;
    },
    directoryOf: readings.directoryOf,
    dispatcherOf: (id) => main.mainsWorkers.get(id),
    open: (slot) => pane.open.call({ slot }),
    // A card's worker is the card's agent from here on, so its record names the pane, the way a ship's does,
    // and the card's last review is over, both halves of it as a ship clears them: left marked, the fix
    // this worker pushes would never be reviewed.
    startWorker(id, { directory: asked, prompt, as, choice, cardId, dispatcherPath, name, asker, pick }) {
      const entry = cardId === null ? undefined : entryForCard(worktrees.entries(), cardId);
      const { slot, index } = paneFromId(id);
      // Once, so that a link an agent changes meanwhile leads the mark below and the start to one place.
      const directory = as === 'agent' ? realPath(asked) : asked;
      const coming = as === 'agent' ? reviewComing(cardId, directory) : null;
      if (coming !== null) return Promise.resolve(coming);
      if (entry) {
        main.reviews.forget(entry.cardId);
        main.giveCardPane({ ...entry, reviewing: false, ...(as === 'agent' && { sandboxed: true }) }, index);
      } else {
        // `--in` leads into a card's worktree too, also through a link.
        const around = as === 'agent' ? worktrees.entries().find(({ worktreePath }) => isInside(directory, realPath(worktreePath))) : undefined;
        if (around) {
          // A review asked for before was of a branch without this agent's work.
          main.reviews.forget(around.cardId);
          worktrees.record({ ...around, sandboxed: true });
        }
        worktrees.takePane(projectIn(slot)?.path ?? '', index, '');
      }
      return pane.dispatch.call({ id, projectPath: projectIn(slot)?.path ?? directory, directory, prompt, resume: null, cardId, dispatcherPath, as, choice, name: startName(name, entry?.title, prompt), asker, pick });
    },
    close: (id) => pane.close.call({ id }),
    modelOf: pane.modelOf,
    taskNameOf: pane.nameOf,
    prompt: main.prompt,
    // The sender's project as this run spells it, which the messages it gets go by.
    send: (id, text, dispatcherPath, from, asker) => pane.send.call({
      id, text, dispatcherPath, asker, from: from && { ...from, project: projectIn(readings.slotOfProject(from.project))?.path ?? from.project },
    }),
    model: (id, name) => pane.model.call({ id, name }),
    mark: (id, state) => main.sendToRenderer('pane:mark', id, state), turnEnded: (id) => main.browser.turnEnded(id),
    reported: main.reported,
    limited: (id, state) => main.sendToRenderer('pane:limit', id, state),
    tell: main.mail.tell, tellProject: main.mail.tellProject, draft: main.mail.draftTo, tellDraft: main.mail.sendDraftTo, gaveReport: main.mail.reported,
    personTyped(id) {
      main.mail.personTyped(id);
      // A screen's box says itself what you sent, to the pool as well (core.ts's personSpoke).
      if (!main.screenIn(id)) main.pool.personTyped(id);
    },
    withdraw: (slot, messageId) => { main.chats.withdraw(slot, messageId).catch(() => undefined); },
    cardWorktree(projectPath, cardId) {
      const entry = entryForCard(worktrees.entries(), cardId);
      return entry?.projectPath === projectPath ? entry.worktreePath : undefined;
    },
    agentAtWorkIn: readings.agentAtWorkIn,
    makeWorktree: main.worktree.makeThrowaway,
    async makeCardWorktree(projectPath, cardId) {
      const board = main.pool.board(projectPath);
      const title = board === null ? undefined : cardById(board, cardId)?.title;
      if (title === undefined) return { refused: `card ${cardId} is not on the board` };
      const coming = reviewComing(cardId, null);
      if (coming !== null) return coming;
      // Until its worktree is on record, a second start would make another.
      if (cardsInMaking.has(cardId)) return { refused: `card ${cardId} is getting its worktree now` };
      cardsInMaking.add(cardId);
      try {
        const made = await main.worktree.makeThrowaway(projectPath, title, undefined, true);
        worktrees.record({ cardId, title, projectPath, branch: made.branch, worktreePath: made.worktreePath, pane: null, startedAt: new Date().toISOString(), reviewing: false, sandboxed: true, ...(made.toSetUp !== undefined && { toSetUp: made.toSetUp }) });
        return made;
      } finally {
        cardsInMaking.delete(cardId);
      }
    },
    setUpLeft(worktreePath) {
      const real = realPath(worktreePath);
      return worktrees.entries().find((entry) => entry.toSetUp !== undefined && realPath(entry.worktreePath) === real)?.toSetUp;
    },
    checkRunFolder,
    holdsWorktree,
    ...main.worktree.throwawayPorts,
    hasKeyboard: main.hasKeyboard,
    // Fresh off the disk, as the pool reads it: a worker's `board move` to Done is written plainly and
    // the move log hears of it only later, so its `pane finish` straight after was told its card was
    // not. The slot count asks on every drain and keeps the copy: a stale one holds a slot longer.
    finishedCard(id, { fresh } = { fresh: false }) {
      const { slot, index } = paneFromId(id);
      return finishedCardIn(worktrees.entries(), projectIn(slot)?.path, index, fresh ? main.pool.board : boardLog.latest);
    },
    paneCard(id) {
      const { slot, index } = paneFromId(id);
      return paneCardIn(worktrees.entries(), projectIn(slot)?.path, index, boardLog.latest);
    },
    openPullRequests: (projectPath) => openPullRequests(runProgram, projectPath, 20_000),
    released(id, reason, output) {
      main.log({ level: 'info', kind: 'pane', project: projectIn(paneFromId(id).slot)?.path, message: `${output}: ${reason}` });
      main.sendToRenderer('pane:released', `Closed pane ${id}: ${reason}`);
    },
    threwAway: (id, said, projectPath) => main.log({ level: 'info', kind: 'worktree', project: projectPath, message: `pane ${id} closed: ${said}` }),
    log: (id, message) => main.log({ level: 'warn', kind: 'pane', project: projectIn(paneFromId(id).slot)?.path, message: `pane ${id} ${message}` }),
    realPath,
    pool: main.pool,
    stallMinutes: main.stallMinutes,
    interrupt: main.interrupt,
    shellsAlive(id) {
      const projectPath = projectIn(paneFromId(id).slot)?.path;
      return projectPath === undefined ? null : shellsOfPane(id, projectPath);
    },
    lastWorkflowRun,
    jobsWaiting: main.jobsWaiting,
    stops: workerStops(main.stopsKept, paneAt),
    hooksLeft: (projectPath) => takeHooksLeft(main.userData, projectPath),
    hookHeard(id) {
      const pane = paneAt(id);
      if (pane !== undefined) dropHookLeft(main.userData, pane.projectPath, pane.index);
    },
  };
}
