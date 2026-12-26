import { workerSessionName } from './dispatch';
import type { SessionPorts } from './session-ports';
import type { Address } from '../messages/message-store';
import { kindRefusal, type AskingAgent } from './asking-agent';
import { sessionWorktrees } from './session-worktrees';
import { sessionLines } from './session-lines';
import { failureText } from '../../shared/errors/failure';
import path from 'node:path';
import { isInside } from '../panes/shell-directory';
import { answered, namesItsTarget, parseSessionCommand, refused, type HookTold, type RunWords, type SessionCommand, type SessionReply, type SessionRequest } from './session-cli';
import { MAIN_INDEX, paneFromId, terminalId, workerAbout } from '../../shared/panes/terminals';
import type { Refused, WorkerState } from '../../shared/app/bridge';
import { waitingText, withJobs, isPaused, pausedAtWork, pausedOnlyOnCi, type DispatchedWorker, type QueueStanding, type StopWaiting, type WorkerStatus } from '../../shared/workers/worker-roster';
import { baseName } from '../../shared/app/base-name';
import { paneLink } from '../../shared/workers/pane-link';
import { doneReport, PAUSE_CEILING_MS, oneLine, REVIEW_HELD, stallNotice } from '../../shared/workers/done-report';
import { stopNotices } from './stop-notices';
import { gaveUpText, RESUME_TEXT, turnFailures } from './turn-failures';
import { liveOwnPane } from './own-pane';
import { askingSlot, sessionSlot } from './asking-slot';
import { askerAddress, askerName, projectAsked, type Asker } from './cross-project';
import { releasedPanes } from './released-panes';
import { briefWarned } from './browser-brief';
import { stalledState, stallWatch, type Stall } from './stall';
import { watchdog } from './watchdog';
import { workHanded } from './work-handed';
import { worktreeHeldText, type WorktreeHeld } from './worktree-held';
import { workerFolder } from './worker-folder';
import { isTyped, promptSources } from './prompt-source';
import { turnsBack, type PaneBack } from './turns-back';
import { bind, isRefused, sessionReply } from '../actions/action';
import { pageFolder } from '../projects/page-folder';
import { paneClaim } from '../actions/pane/claim';
import { paneRelease } from '../actions/pane/release';
import type { WorkerLook } from './auto-release';
import { letGoAndSay, type Throwaway } from '../actions/worktree/throwaway';
import { noticeDrafts } from './notice-drafts';
import { draftRow, tellWithRow } from './row-notice';
import { entryAbout, entryTitle, holdsSlot, ordinal, STOP_SETTLE_MS, type RunWork } from './pane-pool';
import { panePool, type PanePoolActions } from '../actions/pane/queue';
import type { CardStart } from './pane-pool-ports';
import { informationOnly } from '../messages/notice';
import { LIMIT_RESUME_TEXT, limitText, usageLimits, type LimitRead } from './usage-limit';

// What main does with a `session` command: who is asking and what they may touch, against what core.ts
// hands over. Every change to a pane is a pane action (actions/pane/): claim and release are bound here,
// on the ledger of who claimed and ran what; open, close, send and dispatch come in bound by main.
// Nothing here holds a pty or runs git, so the rules can be tested with a fake project behind them.

export type SessionAnswers = ((request: SessionRequest) => Promise<SessionReply>) & {
  // Every worker a session run started that is still open, in the order they ran, then every other open
  // pane holding main's worker (back after a restart, a card shipped from the board, a Claude handed work
  // with pane send), each naming the slot whose main it reports to: one read serves every page's status
  // line and popup.
  workers(): DispatchedWorker[];
  // What the agent in a pane is doing, by the roster's rule, whether or not it is main's worker.
  statusOf(id: string): WorkerStatus;
  // Each pane waiting out the usage limit and its state, by id (usage-limit.ts).
  limits(): Record<string, string>;
  // The account's usage limit while it holds the queue, `usage limit until 4:40pm`, else null.
  limitHold(): string | null;
  // Every start waiting in the pane pool, in the order they start, each naming the slot of the main
  // that queued it, for the same popup; and its withdrawal by that slot's main, as `pane unqueue`.
  queued(): QueueStanding;
  unqueue(slot: number, queueId: string): Promise<{ output: string } | Refused>;
  // The pane stopped being that worker's for good: it closed, or something else started in it. Pane
  // numbers are reused, so without this the next pane at the number is listed as main's worker. Not
  // called when only the agent exits: that worker stays listed, idle, until it is released.
  forget(id: string): void;
  // The main session in `slot` read a message from the session called `sender`: when that is a worker
  // that main dispatched, its next stop needs no notice.
  heard(slot: number, sender: string): void;
  // The main in `slot` wrote to the pane with `message send`: work, as `pane send` is, for a worker of
  // its own, and nothing to any other.
  gaveWork(id: string, slot: number): void;
  // The page whose main hears the worker's report: the one that dispatched it, else its own.
  mainOf(id: string): number;
  // The main session in `slot` began a turn, or ended one after its result was read: a worker's stop
  // notice due in between waits for the end, so the report that turn read drops it.
  mainTurn(slot: number, running: boolean): void;
  // What a worker's hooks report, from a `session notify` or a Claude screen's own hooks.
  notify(id: string, state: WorkerState, waiting?: StopWaiting, told?: HookTold): SessionReply;
  // The worker's Claude ended on its own at work, a death no Stop hook reports, with why: a screen's
  // session error, or the kernel's out-of-memory kill (out-of-memory.ts). It waits on nothing, so main
  // is told as at a stop that said so, and the notice says why. Nothing for a worker already stopped.
  // Whether it was at work, which a review's restart goes by (review-restart.ts).
  ended(id: string, why: string): boolean;
  // The pane's turn ended by its program's own word, a turn stopped with Escape among them, which runs
  // no Stop hook: neither the stall sweep nor the watchdog reads its silence until its next hook.
  turnOver(id: string): void;
  // A restart brought the pane back: whether the last words typed into it were yours.
  typedBefore(id: string, isTyped: boolean): void;
  // A restart brought the pane back with its worker's turn over since before it. Main heard of a finished
  // one then. A pause it is told of only at its ceiling, and that clock died with the app, so it starts
  // again. Without this the pane has no word of its own and reads as at work. `waiting` is what still runs.
  // `isNew`: a new conversation is in the pane, so what was said of the one before no longer holds.
  atRest(id: string, waiting: StopWaiting, lastMessage: string, isNew?: boolean): void;
  // The Claudes of a project a restart brought back, each pane open again (turns-back.ts).
  cameBack(slot: number, projectPath: string, panes: readonly PaneBack[]): void;
  // What the pane's last stop waits on, as `pane list` says it, while worker-roster.ts's pausedAtWork
  // holds for it, else null: the review sweep counts a pause as working and names what it waits on.
  pausedOn(id: string, now: number): string | null;
  // The pane other than `except` holding a worktree, and the refusal saying so: a ship or a review says
  // it as `pane run` does (worktree-held.ts).
  worktreeHeld(worktree: string, except?: string): WorktreeHeld | undefined;
  // The pane is gone, closed by hand or with its project rather than released: its throwaway is let
  // go of as release would (throwaway.ts).
  dropped(id: string): Promise<void>;
  // The open pane standing in a throwaway found on disk at launch, which holds it from now on, or
  // undefined (worktree.sweep).
  hold(throwaway: Throwaway): string | undefined;
  // The pane pool, built here on the slots these workers hold: `pane start`, `queue` and `unqueue` are
  // its, `run` asks it whether the cap is reached, and every state change here that may free a slot
  // drains it.
  pool: PanePoolActions;
  // A ship's or a review's start, through the pool's `start`, told to the main of the page the `board`
  // command ran in, or the card's project's main for one no command asked for.
  startCard(start: CardStart): Promise<{ output: string } | Refused>;
  // Main told, once, of each of its workers at work that has gone silent past the setting (stall.ts).
  // Asked on a timer (worker-channels.ts).
  // Whether any worker is stalled now, listed whether or not main was told. The watchdog looks at every
  // session on the same minute (watchdog.ts).
  tellStalls(): boolean;
  // A hook of the main session in `slot` ran: a sign of life on its clock, which the watchdog reads, and
  // for a stop what main still waits on, a pause the watchdog watches as a worker's.
  mainSigned(slot: number, told: HookTold, waiting?: StopWaiting): void;
  // The main session in `slot` stopped or ended: its pause, transcript and clock go with it, so the next
  // conversation is never told of the old one's shells or workflows. A stop you asked for also calls off
  // a `continue` still waiting; an end nobody asked for keeps it, to start the same conversation again.
  mainStopped(slot: number, asked: boolean): void;
};

export function sessionRequests(ports: SessionPorts): SessionAnswers {
  // What each worker's hooks last said, until it is run again or released. Cleared rather than kept,
  // because a worker run a second time has not finished the second task, with what a done's Stop hook
  // said the session still waits on.
  const states = ports.stops;
  function worktreeHeld(worktree: string, except?: string): WorktreeHeld | undefined {
    const holder = ports.agentAtWorkIn(worktree, except);
    return holder === undefined ? undefined : { holder, refused: worktreeHeldText(holder, worktree, states.get(holder)?.state) };
  }
  // The throwaway worktree each pane was given, let go of whenever the pane goes (throwaway.ts).
  const throwaways = new Map<string, Throwaway>();
  // The panes a release is closing, whose throwaway the release lets go of, not `dropped`.
  const releasing = new Set<string>();
  // Whether what is running in a busy pane is main's worker, so release may kill it. Anything else
  // running there is somebody else's — a dev server, a card a ship gave an agent — and release would
  // kill it. Main's worker always runs as the pane's agent, so a pane that is not running one is not it.
  const mainsWorker = (id: string): boolean => ports.agentIn(id) && ports.dispatcherOf(id) !== undefined;
  // The slot that claimed each pane opened with --project on another project's page. That slot may run
  // and release it as its own, and its main hears the worker's report. Slots are never reused, so an
  // entry left by a project closed since names nobody.
  const dispatchers = new Map<string, number>();
  // Each worker a session run started, until it is released, its number claimed again, or main forgets
  // it (its pane closed or given to something else): the slot whose main ran it, which hears its
  // report, and what it was asked. Kept apart from `dispatchers`, which is who may run the pane, not
  // who did.
  const dispatched = new Map<string, { dispatcher: number; about: string }>();
  const { handedWork, workIn, keepWithWorkIn, reportRead, hasReported } = workHanded(ports.finishedCard);
  // Only main's worker: one it ran or sent work, or a card's agent; a Claude opened by hand and never
  // sent work reports to nobody. The main that claimed it hears, which is another project's when
  // it was claimed with --project. `dispatched` is gone after a restart, so a resumed worker's main is
  // the page its saved dispatcher names, and its own page's only when that page is not open. Asked
  // again when the wait ends, since the pane may have been given to something else by then.
  function mainOf(id: string): number {
    const ran = dispatched.get(id);
    if (ran !== undefined) return ran.dispatcher;
    const dispatcherPath = ports.dispatcherOf(id);
    const slot = dispatcherPath === undefined ? -1 : ports.slotOf(dispatcherPath);
    return slot === -1 ? paneFromId(id).slot : slot;
  }
  // Who hears of the worker after the app sends it something for the main of `dispatcherPath`: still the
  // agent that asked for it, with the project of that agent's page. An asker is a place there, and the
  // same place on another page is somebody else.
  function hearerAfter(id: string, dispatcherPath: string) {
    const asker = ports.askerOf(id);
    return { asker, path: asker === undefined ? dispatcherPath : ports.dispatcherOf(id) ?? dispatcherPath };
  }
  // The mains mid-turn now, by slot, each with whether the turn has run PAUSE_CEILING_MS and the
  // timer that says so. One past it counts as idle, and every notice held for it is told then:
  // `idle` waits on main's background work too, which may never end. One clock for the turn, so a
  // notice is held no longer than the turn's ceiling, whenever it came due.
  const busyMains = new Map<number, { overCeiling: boolean; stop: () => void }>();
  const midTurn = (slot: number) => busyMains.get(slot)?.overCeiling === false;
  // The last message each worker ended a turn with, whole, for its notice and `pane report`. Kept
  // while it works again, so a report still says what it got to; gone with the worker.
  const lastMessages = new Map<string, string>();
  // Why each worker's Claude ended on its own (ended), until it works again or is let go of.
  const endings = new Map<string, string>();
  const prompts = promptSources();
  // The panes on a turn the app's question started (app-question.ts), until a prompt of anyone else's.
  const appTurns = new Set<string>();
  // The transcript each pane's session last named, which the watchdog finds its workflows beside.
  const transcripts = new Map<string, string>();
  // Each main's pause, from its last stop, until its next hook: main is in no `states`, being no worker.
  const mainPauses = new Map<string, { waiting: StopWaiting; since: number }>();
  // When each worker's hooks last spoke, for its stall (stall.ts).
  const stalls = stallWatch(ports.stallMinutes);
  const releasedLedger = releasedPanes();
  // The main each worker's last stop was heard for, which its notice goes to: by the time it is told
  // the worker may have exited, its pane cleared, and mainOf would name the page the pane sits on.
  // Kept past forgetWorker: every stop of main's worker sets it before its notice can be told.
  const reportsTo = new Map<string, number>();
  // Every time a worker is let go of: its stop, its last message and whose turn it was on.
  const forgetWorker = (id: string) => {
    states.delete(id);
    if (dispatched.has(id) || lastMessages.has(id)) releasedLedger.letGo(id, nameOfPane(id), lastMessages.get(id), Date.now());
    appTurns.delete(id);
    transcripts.delete(id);
    notices.forget(id);
    stalls.forget(id);
    lastMessages.delete(id);
    endings.delete(id);
    prompts.forget(id);
    pool.forget(id);
    failures.forget(id);
    limits.forget(id);
    watch.forget(id);
    back.forget(id);
  };
  // Whether the worker is on main's turn: main's, and not on a turn you typed (prompt-source.ts).
  const onMainsTurn = (id: string) => mainsWorker(id) && !prompts.fromUser(id);
  // The main a worker's notice goes to.
  const reportKey = (id: string) => ports.agentHearing(id) ?? mainOf(id);
  const noticeSlot = (id: string) => reportsTo.get(id) ?? reportKey(id);
  const drafts = noticeDrafts(ports);
  // What a worker's stop is told as, by its row, or null for one main is told nothing of. Not for a turn
  // you typed into the worker yourself (prompt-source.ts), nor a pause of one that already reported or
  // whose work is in: what it waits on is moot. Nor a pause waiting only on CI (pausedOnlyOnCi): the
  // ceiling timer has measured the time already, and the end of the CI wait gives the pause a fresh
  // ceiling (the ci-resume below).
  //
  // A finished stop was main's worker's when its hook was heard, since only one reaches `state`, and
  // stays its report when the pane no longer holds main's worker by the time it is told: a worker
  // that exits inside the settle has its pane cleared by its death before anything forgets it
  // (workers-decision-18).
  function noticeOf(id: string, paused: boolean): ((row: string) => string) | null {
    if (prompts.fromUser(id)) return null;
    if (paused && (!mainsWorker(id) || hasReported(id) || workIn(id) || pausedOnlyOnCi(states.get(id)?.waiting, sureWakes(id)))) return null;
    // Read now: a notice told as the worker is let go of (forget) is written after its state is gone.
    const [name, said, ended, card] = [nameOfPane(id), lastMessages.get(id), endings.get(id), ports.paneCard(id)];
    // Read when the row is, after the forge answers, by which time the sweep has queued the review.
    const held = (row: string) => (card !== undefined && pool.reviewHeld(card.id) ? `${row}\t${REVIEW_HELD}` : row);
    return (row) => doneReport(name, id, held(row), paused, said, ended);
  }
  const notices = stopNotices({
    midTurn: (id) => midTurn(noticeSlot(id)),
    due(id, paused) {
      const text = noticeOf(id, paused);
      if (text !== null) drafts.write(id, noticeSlot(id), text(draftRow(rowOf(id))));
    },
    calledOff: drafts.callOff,
    notice(id, paused) {
      const text = noticeOf(id, paused);
      if (text === null) return drafts.callOff(id);
      if (!paused) ports.gaveReport(id, noticeSlot(id));
      return tellRow(id, text, noticeSlot(id), drafts.take(id));
    },
    finished: (id, read) => ports.mark(id, read ? 'reported' : 'done'),
  });
  // A turn ended on an API error, sent `continue` again. Main gets it in its own queue. A main's worker
  // on main's turn gets it through pane.send, with the line asking for its report; any other pane, a
  // screen opened by hand or a turn you typed, gets the bare text, which hands it to no main. A pane on
  // the app's own question gets nothing: either prompt would end the app turn, and its answer would
  // stand as the worker's report; the tabs it left go to you when it is let go of. Main stays given up
  // after its notice, which is itself one more turn (turn-failures.ts).
  // The watchdog's words to a session go the same way (watchdog.ts).
  function resumeWith(id: string, text: string): void {
    const { slot, index } = paneFromId(id);
    if (index === MAIN_INDEX) return void ports.tell(slot, text);
    if (!onMainsTurn(id)) return ports.prompt(id, text);
    const notSent = (why: string) => ports.log(id, `\`${oneLine(text).slice(0, 60)}\` not sent: ${why}`);
    const { path: dispatcherPath, asker } = hearerAfter(id, ports.projectPath(mainOf(id)) ?? '');
    ports.send(id, text, dispatcherPath, null, asker).then(
      (sent) => { if (isRefused(sent)) notSent(sent.refused); },
      (error: unknown) => notSent(failureText(error)),
    );
  }
  const notSentOnAppQuestion = (id: string, text: string) => ports.log(id, `\`${oneLine(text).slice(0, 60)}\` not sent: on the app's own question`);
  const failures = turnFailures({
    log: ports.log,
    resume: (id) => resumeWith(id, RESUME_TEXT),
    gaveUp(id, apiError, tries) {
      const isMain = paneFromId(id).index === MAIN_INDEX;
      ports.tell(reportKey(id), gaveUpText(isMain ? 'main' : nameOfPane(id), id, apiError, tries));
      return isMain;
    },
  });
  // A turn that ended on the usage limit: the pane's bar says so, main's worker's main is told once
  // with nothing to answer, since a turn of main's own would end on the same limit, and the pane is
  // sent `continue` once it resets (usage-limit.ts). A pane on the app's own question is never sent
  // it: the question's `running` hook marks its wait as working before the turn is the app's (record),
  // and the question's own end on the limit only holds the queue (turnFailed).
  const limits = usageLimits({
    log: ports.log,
    resume: (id) => resumeWith(id, LIMIT_RESUME_TEXT),
    stopped(id, until, line) {
      if (paneFromId(id).index !== MAIN_INDEX && mainsWorker(id)) ports.tell(reportKey(id), informationOnly(limitText(nameOfPane(id), id, until, line)));
    },
    marked: ports.limited,
  });
  // A notice to the worker's main carrying its `pane status` line (row-notice.ts), and how to take it back.
  const rowOf = (id: string) => ({ head: lines.paneHead(id), directory: ports.directoryOf(id) ?? '', card: ports.paneCard(id) });
  const tellRow = (id: string, text: (row: string) => string, slot = reportKey(id), draft?: string): (() => void) => tellWithRow({
    draft: (said) => ports.draft(slot, said),
    tell: (key, said) => ports.tellDraft(slot, key, said),
    withdraw: (messageId) => ports.withdraw(slot, messageId),
    openPullRequests: () => ports.openPullRequests(paneProject(id) ?? ''),
  }, rowOf(id), text, draft);

  // A worker the asking project may run or release, open, or why it is not one: one of its own panes,
  // or one it claimed or dispatched elsewhere, the last kept across a restart. Main and the editor are
  // never a worker: one is where the asking happens, the other holds nvim.
  function worker(id: string, slot: number): string | null {
    const { slot: paneSlot, index } = paneFromId(id);
    if (paneSlot !== slot && dispatchers.get(id) !== slot && mainOf(id) !== slot) return `${id} is not a pane of this project`;
    if (!ports.openPanes(paneSlot).includes(index)) return `${id} is not open — claim prints one that is`;
    if (index === MAIN_INDEX) return `${id} is the main session, which is never a worker`;
    return null;
  }

  function stateOf(id: string): string {
    if (paneFromId(id).index === MAIN_INDEX) return 'main';
    const limited = limits.stateOf(id);
    if (limited !== null) return limited;
    if (!ports.agentIn(id)) {
      const program = ports.busyWith(id);
      return program === null ? 'idle' : `busy ${program}`;
    }
    const said = states.get(id);
    if (said?.state === 'done' && mainsWorker(id) && workIn(id)) return `done, work in: pane finish ${id}`;
    if (isPaused(said?.waiting)) return `paused, ${waitingText(said.waiting)}`;
    if (said !== undefined) return said.state;
    const silent = silentAtWork(id);
    return silent === null ? 'running' : stalledState(silent);
  }

  // How long main's worker, at work by its hooks' last word, has been silent, once that is a stall. A
  // Claude nobody handed work runs no hooks of the app's, so it is never one.
  const silentAtWork = (id: string): Stall | null => (mainsWorker(id) && states.get(id) === undefined ? stalls.silentFor(id) : null);

  const claim = bind(paneClaim, {
    ...ports,
    claimedBy(id, slot) {
      dispatched.delete(id);
      handedWork(id);
      if (slot === null) dispatchers.delete(id);
      else dispatchers.set(id, slot);
    },
  });

  // The pane's own project, which is where its worker works and whose cards and worktrees it takes.
  const paneProject = (id: string): string | undefined => ports.projectPath(paneFromId(id).slot);
  // The session name of the worker in the pane, which its reports to main are signed with.
  const nameOfPane = (id: string): string => workerSessionName(paneProject(id) ?? '', paneFromId(id).index);

  async function run(id: string, slot: number, dispatcherPath: string, words: RunWords): Promise<SessionReply> {
    const { prompt, as, choice, name, asker } = words;
    // First: a worktree made for another kind is set up with the person's full rights.
    const refusal = kindRefusal(asker, as) ?? worker(id, slot);
    if (refusal !== null) return refused(refusal);
    const projectPath = pageFolder(ports, paneFromId(id).slot);
    if (isRefused(projectPath)) return refused(`${id} is not in a project open in Dashboard`);
    if (ports.agentIn(id)) return refused(`${id} already has a worker running — release it or claim another`);
    const program = ports.busyWith(id);
    if (program !== null) return refused(`${id} is running ${program} — claim another`);
    const place = await workerFolder(id, projectPath, words, ports, {
      throwaways, worktreeHeld, about: (other) => dispatched.get(other)?.about, state: (other) => states.get(other)?.state,
    });
    if (isRefused(place)) return refused(place.refused);
    const { directory, cardId, addedPrompt, caveats } = place;
    const { index } = paneFromId(id);
    forgetWorker(id);
    const started = await ports.startWorker(id, { directory, prompt: prompt + addedPrompt, as, choice, cardId, dispatcherPath, name, asker });
    if (isRefused(started)) return refused(started.refused);
    dispatched.set(id, { dispatcher: slot, about: workerAbout(prompt) });
    handedWork(id);
    // As its hooks would say it, so a status line counting the asker's workers counts this one now.
    ports.mark(id, 'running');
    return answered(`started ${workerSessionName(projectPath, index)} in ${id}, in ${directory}${caveats} ${paneLink(id)}`);
  }

  // `pane start`: `asked` is its --project's folder, null for the asker's own.
  function start(command: Extract<SessionCommand, { kind: 'start' }>, projectPath: string, folder: string | null, asked: string | null): Promise<{ output: string } | Refused> | Refused {
    const { project, first, after, prompt, card, worktree, from, as, choice, name, asker } = command;
    const refusedKind = kindRefusal(asker, as);
    if (refusedKind !== null) return { refused: refusedKind };
    return pool.start.call({
      dispatcherPath: projectPath, projectPath: asked ?? projectPath, cardId: card, after, first, returnTo: null,
      work: { kind: 'run', project, prompt, card, worktree, from, folder, as, choice, ...(name === undefined ? {} : { name }), ...(asker && { asker }) },
    });
  }

  // A queued `pane start`, started: a pane claimed for it as claim would, and run in it. A pane claimed
  // for a run that is refused is released again.
  async function startRun(dispatcherPath: string, work: RunWork): Promise<{ output: string } | Refused> {
    const slot = ports.slotOf(dispatcherPath);
    if (slot === -1) return { refused: `${dispatcherPath} is not open` };
    const claimed = await claim.call({ slot, project: work.project });
    if (isRefused(claimed)) return claimed;
    const id = claimed.output;
    const ran = await run(id, slot, dispatcherPath, work);
    if (ran.ok) return { output: ran.output };
    await release.call({ id });
    return { refused: ran.output };
  }

  const release = bind(paneRelease, {
    ...ports,
    mainsWorker,
    // The pane drops as it closes, and a dropped throwaway is the release's to let go of and answer for.
    async close(id) {
      releasing.add(id);
      try {
        return await ports.close(id);
      } finally {
        releasing.delete(id);
      }
    },
    forget(id) {
      forgetWorker(id);
      dispatchers.delete(id);
      dispatched.delete(id);
      handedWork(id);
      const throwaway = throwaways.get(id);
      throwaways.delete(id);
      return throwaway;
    },
  });

  // Text main sends an agent is work handed to it (pane.send): listed as main's worker if no run made
  // it one, and at work from now, as its prompt hook will say, so nothing closes it on its last stop.
  async function send(id: string, slot: number, dispatcherPath: string, text: string, from: Address | null = null, asker?: AskingAgent): Promise<{ output: string } | Refused> {
    const sent = await ports.send(id, text, dispatcherPath, from, asker);
    if (isRefused(sent) || !sent.handed) return sent;
    if (!dispatched.has(id)) dispatched.set(id, { dispatcher: slot, about: workerAbout(text) });
    putToWork(id);
    return sent;
  }
  function putToWork(id: string): void {
    handedWork(id);
    notify(id, 'running');
  }

  // Every open pane of every open page, main's included.
  const openPaneIds = (): string[] => ports.openSlots()
    .flatMap(({ slot }) => ports.openPanes(slot).map((index) => terminalId(slot, index)));

  // What auto-release.ts decides a worker's close on.
  const look = (id: string): WorkerLook => ({
    handedToMain: mainsWorker(id),
    hasKeyboard: ports.hasKeyboard(id),
    state: states.get(id)?.state ?? 'running',
    typedByUser: prompts.fromUser(id),
  });
  const worktrees = sessionWorktrees(ports, {
    paneProject, worker, openPaneIds, look,
    send(id, slot, dispatcherPath, text) {
      const { path: hearer, asker } = hearerAfter(id, dispatcherPath);
      return send(id, slot, hearer, text, null, asker);
    },
    release: (id) => release.call({ id }),
    keepWithWorkIn,
  });
  const lines = sessionLines(ports, {
    stateOf, worker, mainsWorker, mainOf, nameOfPane, silentAtWork, limited: limits.stateOf,
    lastMessage: (id) => lastMessages.get(id),
    released: releasedLedger,
    dispatched,
    said: (id) => states.get(id),
  });

  // What the pane's agent waits on that is sure to wake it: its own CI waits, which end in their run's
  // own answer, and the jobs it registered, whose results are typed into it. worker-roster.ts reads them
  // as `ciWaits` for the pause and its notice, for both wake it the same way.
  const sureWakes = (id: string): number => pool.ciWaits(id) + ports.jobsWaiting(id).length;
  // Whether the pane holds one of the pool's slots. Only a CI wait gives its slot back: a job's result
  // is typed straight in, with no pane.ci-resume to ask for the slot again, so a worker waiting on a
  // job keeps it, and the jobs ending never wake more workers than the cap.
  const holds = (id: string): boolean => {
    const said = states.get(id);
    return holdsSlot({ mainsWorker: mainsWorker(id), state: said?.state, waiting: said?.waiting, workIn: workIn(id), ciWaits: pool.ciWaits(id), quietFor: said === undefined ? 0 : Date.now() - said.since });
  };
  // worker-roster.ts's pausedAtWork for the pane's last stop, which the review sweep and the pane's
  // folder read.
  const stillPausedAtWork = (id: string, now: number): boolean => {
    const said = states.get(id);
    return said !== undefined && pausedAtWork(said.waiting, said.since, now, sureWakes(id));
  };
  // The project of the page a main's worker is on, the one its slot counts against. Main is never one.
  const workerPage = (id: string): string | null => (paneFromId(id).index !== MAIN_INDEX && mainsWorker(id) ? paneProject(id) ?? null : null);
  // The open panes holding a slot, by the project of the page each is on.
  const holding = (): Map<string, number> => {
    const running = new Map<string, number>();
    for (const id of openPaneIds()) {
      const page = workerPage(id);
      if (page !== null && holds(id)) running.set(page, (running.get(page) ?? 0) + 1);
    }
    return running;
  };
  const pool = panePool(ports.pool.saved, {
    ...ports.pool,
    // The usage limit holds the queue as the usage cap does, ahead of it: the same gate, notices and line.
    budget: () => limits.hold() ?? ports.pool.budget(),
    running: holding,
    worker: workerPage,
    holds,
    open: (projectPath) => ports.slotOf(projectPath) !== -1,
    begin: (entry) => (entry.work.kind === 'run' ? startRun(entry.dispatcherPath, { ...entry.work, card: entry.cardId }) : ports.pool.beginCard(entry, entry.work)),
    tell(dispatcherPath, notice, asker) {
      const agent = asker && ports.agentAt(dispatcherPath, asker);
      if (agent === undefined) ports.tellProject(dispatcherPath, notice);
      else ports.tell(agent, notice);
    },
  });

  // Send and release are refused a pane the asker may not touch before the action is asked.
  // A release or finish the command asked for, by the session it came from (released-panes.ts).
  const releaseAsked = (id: string, slot: number, asker: Asker, act: () => Promise<{ output: string } | Refused>) => onWorker(id, slot, () => releasedLedger.askedBy(id, askerName(asker), act));
  async function onWorker(id: string, slot: number, act: () => Promise<{ output: string } | Refused>): Promise<SessionReply> {
    const refusal = worker(id, slot);
    return refusal === null ? sessionReply(await act()) : refused(refusal);
  }

  // Whether the hook belongs to such a turn, which leaves the worker's report, notice and prompts as
  // its own last turn left them. A tool call inside it, or the session waking itself, types no prompt,
  // so only one typed by somebody else ends it (prompt-source.ts's isTyped).
  function onAppTurn(id: string, state: WorkerState, told: HookTold): boolean {
    if (state === 'done') return appTurns.delete(id);
    if (told.appAsks === true) appTurns.add(id);
    else if (isTyped(told.promptSource) || told.handed === true) appTurns.delete(id);
    return appTurns.has(id);
  }

  // Why a hook about the pane is not heard: it is not open. Its id is already this run's (liveOwnPane).
  function notOpen(id: string): SessionReply | null {
    const { slot, index } = paneFromId(id);
    return ports.openPanes(slot).includes(index) ? null : refused(`${id} is not open`);
  }

  // A hook's word: a stop's waits counting the jobs the worker registered and waits on, each a wait the
  // app wakes it from by typing the job's result in (jobs-decision-4).
  function notify(id: string, state: WorkerState, waiting?: StopWaiting, told: HookTold = {}): SessionReply {
    // A stop too: a failed turn's end can be heard once the next turn's last `running` hook was
    // (turns-back.ts). Not a question, which an agent of the runner's can still ask of a turn being
    // stopped, nor `ended`: the watchdog's interrupt can end the turn on an error, and `continue` follows.
    if (state !== 'blocked') failures.callOff(id);
    return record(id, state, waiting, told, state === 'done' ? ports.jobsWaiting(id) : []);
  }

  function record(id: string, state: WorkerState, left?: StopWaiting, told: HookTold = {}, jobs: readonly string[] = []): SessionReply {
    const waiting = withJobs(left, jobs);
    const closed = notOpen(id);
    if (closed) return closed;
    stalls.sign(id, told);
    if (told.transcript !== undefined) transcripts.set(id, told.transcript);
    if (state === 'running') {
      limits.working(id);
      back.working(id, told.promptSource);
    }
    if (state === 'done') limits.forget(id);
    if (onAppTurn(id, state, told)) return answered('');
    if (told.lastMessage !== undefined) {
      lastMessages.set(id, told.lastMessage);
      ports.reported(id, told.lastMessage, told.transcript);
    }
    if (state === 'running') {
      endings.delete(id);
      prompts.prompted(id, told.promptSource, told.handed === true);
      if (isTyped(told.promptSource) && prompts.fromUser(id)) ports.personTyped(id);
      states.began(id, prompts.fromUser(id));
    } else states.set(id, { state, waiting, left, since: Date.now(), byUser: prompts.fromUser(id) });
    if (state === 'done') pool.settle(id, waiting?.background ?? 0);
    // Main's worker is marked finished by its notice's verdict (stopNotices' finished), any other
    // worker on a stop that waits on nothing: a turn ended on a CI wait is not a finish.
    if (state !== 'done' || (!mainsWorker(id) && !isPaused(waiting))) ports.mark(id, state);
    if (mainsWorker(id)) reportsTo.set(id, reportKey(id));
    if (mainsWorker(id)) notices.state(id, state, waiting);
    if (state === 'done' && !isPaused(waiting)) ports.turnEnded(id);
    pool.drain();
    if (state === 'done') drainSoon();
    return answered('');
  }

  // The slot a turn's end frees comes free only once the end settles.
  const drainSoon = () => { setTimeout(pool.drain, STOP_SETTLE_MS).unref(); };

  function ended(id: string, why: string): boolean {
    // Only a worker at work: one whose last stop ended its work already told main it stopped, and a
    // /exit typed after it, or a crash a minute after a killed tsc, is no death at work. A blocked or
    // paused worker is still at work, and main waits on it.
    const last = states.get(id);
    if (last?.state === 'done' && !isPaused(last.waiting)) return false;
    endings.set(id, why);
    // Its Claude is gone: no job it registered can wake it, and main hears of the death at once.
    record(id, 'done', { background: 0, scheduled: 0 });
    return true;
  }

  // Every session the app runs, looked at each minute for a stall nothing else wakes (watchdog.ts). A
  // turn on the app's own question is left as turnFailed leaves it.
  const watch = watchdog({
    panes: openPaneIds,
    inTurn(id) {
      const { slot, index } = paneFromId(id);
      // A main paused on a background agent, a Monitor or a workflow is held mid-turn by the CLI
      // (workers-decision-1), waiting on that work, not on the model.
      if (index === MAIN_INDEX) return busyMains.has(slot) && !mainPauses.has(id);
      return ports.agentIn(id) && states.get(id) === undefined && !appTurns.has(id);
    },
    unanswered: stalls.unanswered,
    paused(id) {
      // Main's pause is its own hooks' word; a pane's holds only while its agent runs.
      const said = paneFromId(id).index === MAIN_INDEX ? mainPauses.get(id) : ports.agentIn(id) ? states.get(id) : undefined;
      if (said?.waiting === undefined || !isPaused(said.waiting)) return null;
      return { waiting: said.waiting, since: said.since, transcript: transcripts.get(id) };
    },
    shellsAlive: ports.shellsAlive,
    lastWorkflowRun: ports.lastWorkflowRun,
    interrupt: ports.interrupt,
    failed: failures.failed,
    tell: resumeWith,
    log: ports.log,
  });

  // A StopFailure hook's, from any session the app starts, main's included.
  // One that ended on the usage limit waits it out instead (limits, above), its stall clock stopped:
  // hours of silence on the limit are neither a stall nor a request unanswered. That holds on the app's
  // own question too: the queue is held, though the pane's state, its main and its `continue` are left
  // alone, the turn not being its work (app-question.ts). Any other failure there
  // is not counted as a try: the app's question gets no `continue` (failures, above).
  function turnFailed(id: string, error: string, limit: LimitRead | undefined): SessionReply {
    const closed = notOpen(id);
    if (closed) return closed;
    if (limit !== undefined && limits.failed(id, limit, !appTurns.has(id))) {
      failures.forget(id);
      stalls.over(id);
    } else if (appTurns.has(id)) notSentOnAppQuestion(id, RESUME_TEXT);
    else failures.failed(id, error);
    return answered('');
  }

  const answerRequest = async (request: SessionRequest): Promise<SessionReply> => {
    const parsed = parseSessionCommand(request.args);
    if (!parsed.ok) return refused(parsed.message);
    const command = liveOwnPane(ports, parsed.command, request.paneProject);
    if (isRefused(command)) return refused(command.refused);
    if ((command.kind === 'notify' || command.kind === 'failed') && notOpen(command.id) === null) ports.hookHeard(command.id);
    if (command.kind === 'notify') return notify(command.id, command.state, command.waiting, command.told);
    if (command.kind === 'failed') return turnFailed(command.id, command.error, command.limit);
    const folderSlot = sessionSlot(ports.slotOf, request);
    const slot = askingSlot(command, folderSlot);
    // From outside every project only words that name their target are answered: a claim --project
    // opens its worker in the named project, which is then its asker, and list --all lists every one.
    // There a pane id whose page is not open is the id's fault, not the folder's.
    const found = pageFolder(ports, slot);
    if (slot === -1 ? !namesItsTarget(command) : isRefused(found)) {
      const blamed = folderSlot === -1 && 'id' in command ? command.id : request.directory;
      return refused(`${blamed} is not in a project open in Dashboard`);
    }
    // Empty only for a command that names its target from outside every project.
    const projectPath = isRefused(found) ? '' : found;
    // --in is typed relative to where the command ran, main's own folder most often: resolved once
    // here, before `run` and `start` part.
    const folder = 'folder' in command && command.folder !== null ? path.resolve(request.directory, command.folder) : null;
    // The switch's answer, warned when it handed a worker a brief naming another browser (browser-brief.ts).
    const answer = async (asked: string | null): Promise<SessionReply> => {
      switch (command.kind) {
        case 'claim': return sessionReply(await claim.call({ slot, project: command.project }));
        case 'list': return lines.list(slot, command.all, command.reports);
        case 'send': return await onWorker(command.id, slot, () => send(command.id, slot, projectPath, command.text, askerAddress(request), request.asker));
        case 'model': return await onWorker(command.id, slot, () => ports.model(command.id, command.name));
        case 'start': return sessionReply(await start({ ...command, asker: request.asker }, projectPath, folder, asked));
        case 'queue': return sessionReply(await pool.queue.call({ queueId: command.queueId }));
        case 'unqueue': return sessionReply(await pool.unqueue.call({ queueId: command.queueId, dispatcherPath: projectPath }));
        case 'run': {
          // The queue's gates (startHeld: a restart not done, the caps, the budget) hold for a pane main
          // already holds as well; pane start queues past them. The pane counts against its page's
          // project, which a claim --project makes another than main's, and holds its slot from here:
          // a --worktree run takes minutes before its agent is in the pane.
          const held = pool.hold(paneProject(command.id) ?? projectPath, () => run(command.id, slot, projectPath, { ...command, folder, asker: request.asker }));
          return typeof held === 'string' ? refused(held) : await held;
        }
        case 'release': return await releaseAsked(command.id, slot, request, () => release.call({ id: command.id }));
        case 'finish': return await releaseAsked(command.id, slot, request, () => worktrees.finish(command.id));
        case 'report': return lines.report(command.id, slot);
        case 'status': return await lines.status(slot, projectPath);
        case 'landed': return await worktrees.landed(slot, projectPath, command.by, command.name, command.from);
        case 'held': return answered(worktreeHeld(command.worktree)?.holder ?? '');
        case 'conflicted': return await worktrees.conflicted(slot, projectPath, command.branch, command.pullRequest, command.from);
        case 'ci-wait': return sessionReply(await pool.ciWait.call({ id: command.id, pid: command.pid }));
        case 'ci-resume': {
          const resumed = await pool.ciResume.call({ id: command.id, pid: command.pid });
          // A `pr land` goes on after its checks: a pause the CI wait held back has the ceiling again.
          notices.recheck(command.id);
          return sessionReply(resumed);
        }
      }
    };
    try {
      // A --project, a claim's or a start's, read here, where the asker is known.
      const asked = 'project' in command ? projectAsked(request, command.project, ports.findProject) : { path: null };
      if (isRefused(asked)) return refused(asked.refused);
      const reply = await answer(asked.path);
      return briefWarned(command, reply, ('id' in command ? paneProject(command.id) : asked.path) ?? projectPath);
    } catch (error: unknown) {
      return refused(`session ${command.kind} failed: ${failureText(error)}`);
    } finally {
      // Whatever the command changed may have freed a slot: a release, a finish, `landed` keeping a
      // worker with its work in.
      pool.drain();
    }
  };
  const back = turnsBack({
    stops: states, hooksLeft: ports.hooksLeft, jobsWaiting: (id) => ports.jobsWaiting(id), mainsWorker, prompts, lastMessages, notices, stalls, notify, hear: answerRequest, drainSoon,
  });
  return Object.assign(answerRequest, {
    ...back,
    workers: lines.workers,
    statusOf: lines.statusOf,
    limits: limits.states,
    limitHold: limits.holding,
    queued() {
      const { entries, held, heldBy } = pool.entries();
      return {
        entries: entries.map(({ entry, waits }, at) => ({
          id: entry.id, dispatcher: ports.slotOf(entry.dispatcherPath), project: baseName(entry.projectPath),
          place: ordinal(at + 1), about: entryAbout(entry), title: entryTitle(entry), waits,
        })),
        held,
        heldBy,
      };
    },
    unqueue(slot: number, queueId: string) {
      const dispatcherPath = pageFolder(ports, slot);
      return isRefused(dispatcherPath) ? Promise.resolve(dispatcherPath) : pool.unqueue.call({ queueId, dispatcherPath });
    },
    notify,
    ended,
    worktreeHeld,
    pausedOn(id: string, now: number) {
      const said = states.get(id);
      return said?.waiting !== undefined && stillPausedAtWork(id, now) ? waitingText(said.waiting) : null;
    },
    mainOf,
    gaveWork(id: string, slot: number) { if (mainsWorker(id) && mainOf(id) === slot) putToWork(id); },
    pool,
    startCard({ askedFrom, ...start }: CardStart) {
      const asker = askedFrom === null ? undefined : ports.projectPath(ports.slotOf(askedFrom));
      return pool.start.call({ ...start, dispatcherPath: asker ?? start.projectPath });
    },
    // A stall is taken back if the worker speaks again before main reads it, as its stop notice is.
    tellStalls() {
      watch.sweep();
      if (limits.sweep()) pool.drain();
      return stalls.sweep({
        panes: openPaneIds, silentAtWork, fromUser: prompts.fromUser,
        tellPane: (id, { minutes, tool }) => tellRow(id, (row) => stallNotice(nameOfPane(id), id, minutes, row, tool)),
      });
    },
    mainSigned(slot: number, told: HookTold, waiting?: StopWaiting) {
      const id = terminalId(slot, MAIN_INDEX);
      stalls.sign(id, told);
      if (told.transcript !== undefined) transcripts.set(id, told.transcript);
      if (isPaused(waiting)) mainPauses.set(id, { waiting, since: Date.now() });
      else mainPauses.delete(id);
    },
    mainStopped(slot: number, asked: boolean) {
      const id = terminalId(slot, MAIN_INDEX);
      if (asked) {
        failures.forget(id);
        limits.forget(id);
      }
      mainPauses.delete(id);
      transcripts.delete(id);
      stalls.forget(id);
      watch.forget(id);
    },
    async dropped(id: string) {
      releasedLedger.leftPane(id);
      pool.drain();
      const throwaway = throwaways.get(id);
      if (throwaway === undefined || releasing.has(id)) return;
      throwaways.delete(id);
      ports.threwAway(id, await letGoAndSay(ports, throwaway), throwaway.projectPath);
    },
    hold(throwaway: Throwaway) {
      const real = ports.realPath(throwaway.worktreePath);
      const held = [...throwaways].find(([, each]) => ports.realPath(each.worktreePath) === real);
      if (held !== undefined) return held[0];
      const id = openPaneIds().find((each) => {
        const there = ports.directoryOf(each);
        return there !== undefined && isInside(ports.realPath(there), real);
      });
      if (id !== undefined && !throwaways.has(id)) throwaways.set(id, throwaway);
      return id;
    },
    // Forgotten while still dispatched, so the report its stop notice may carry goes to the right main.
    forget: (id: string) => { forgetWorker(id); dispatched.delete(id); handedWork(id); pool.drain(); },
    // Every open pane, not only `dispatched`: a worker resumed at launch was never dispatched.
    // Only a pane whose notice would go to the main that read it, by the rule `notice` uses: two
    // projects in folders of one name give their workers one name.
    heard(reader: number, sender: string) {
      const id = openPaneIds()
        .find((each) => nameOfPane(each) === sender && mainsWorker(each)
          && mainOf(each) === reader);
      if (id === undefined) return;
      notices.reported(id);
      reportRead(id);
    },
    mainTurn(slot: number, running: boolean) {
      if (running) {
        failures.callOff(terminalId(slot, MAIN_INDEX));
        limits.working(terminalId(slot, MAIN_INDEX));
        if (busyMains.has(slot)) return;
        const turn = { overCeiling: false, stop: () => clearTimeout(timer) };
        const timer = setTimeout(() => { turn.overCeiling = true; notices.turnOver(); }, PAUSE_CEILING_MS);
        return void busyMains.set(slot, turn);
      }
      busyMains.get(slot)?.stop();
      busyMains.delete(slot);
      notices.turnOver();
      // A turn's end writes a fresh budget reading.
      pool.drain();
    },
  });
}
