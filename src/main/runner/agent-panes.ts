import type { AgentPanePush, AgentPaneRead, AgentPaneState, Refused, WorkerState } from '../../shared/app/bridge';
import type { StopWaiting } from '../../shared/workers/worker-roster';
import { isAgentPick, type AgentPick } from '../../shared/agents/agent-pick';
import { isAtWork, type StateRecord } from '../../shared/agents/agent-record';
import type { SessionLine } from '../../shared/agents/session-line';
import { isRecord } from '../../shared/app/is-record';
import { MAIN_INDEX, mainSlotOf, paneFromId, terminalId } from '../../shared/panes/terminals';
import { sessionKey } from '../../shared/workers/screen-key';
import { isRefused } from '../actions/action';
import { isInside } from '../panes/shell-directory';
import type { AgentActions } from '../actions/agent/agent-actions';
import type { KeptValue } from '../records/state';
import { readAskingAgent, type AskingAgent } from '../workers/asking-agent';
import type { HookTold } from '../workers/session-cli';
import { doesNoMore } from '../sandbox/looser-switches';
import { heldAs, type AgentStore } from './agent-store';
import { joinedLines } from './joined-lines';
import { lastMessage } from './last-message';
import { followCalls, runningIn, type ToolCalls } from './running-calls';

// Panes that hold a session of the runner's (docs/agents/README.md#the-screen). As under a Claude screen, the
// pane keeps its shell, hidden, and the renderer draws the session over it. Which session is in which pane
// is kept in the records, so a restart opens it on the same one, and everything that was said comes from there.

// One object for as long as the pane is there, whichever session it holds: whoever waited can tell by it
// that the pane closed meanwhile, also when the next one has its id.
type Kept = {
  projectPath: string; index: number; directory: string; session: string;
  // The work a main or an agent gave it last. Left out for one that was given none.
  worker?: Omit<AgentWork, 'prompt' | 'pick'>;
  // Whether that is why it is there. One the person opened stays theirs when it is handed work.
  isWorker?: true;
  // The session of the agent that started it, which its own switches are held to. Work from another changes
  // who hears of it, and not this.
  startedBy?: string;
  // What was picked for the conversation in it, by the person in the message box or for its work, and the
  // session that conversation goes on from. A new one with /new has neither.
  pick?: AgentPick;
  from?: string;
  // A main's: whom the rules named as its conversation began. Not what it runs on, which can be a second choice
  // or a model picked since.
  ruled?: AgentPick;
  // Its turn's end is still to be told: the app can be closed when it comes.
  isAtWork?: boolean;
  // Its last turn left work in the background, which main has not heard of. A restart ends that work with the
  // agent, and no later turn tells it.
  isPaused?: boolean;
  // How far the records were when it was given its last text: an end up to there is of a turn before it.
  givenAt?: number;
  // Whether what it was given last is the person's own words.
  isTyped?: boolean;
};

// A worker's task, the page whose main it is on the books of, and the agent that hears its report in place
// of that main, when one asked for it.
// `pick` is an agent named for it in place of the rules' own.
export type AgentWork = { prompt: string; dispatcherPath: string; taskName: string | null; asker?: AskingAgent; pick?: AgentPick };

type ForWhoever = { writtenFor: string | undefined };

export type AgentPanePorts = {
  kept: KeptValue;
  store: Pick<AgentStore, 'session' | 'lines' | 'isBegun' | 'openQuestions' | 'lastState'>;
  actions: Pick<AgentActions, 'open' | 'send' | 'stop' | 'cancel' | 'choose'>;
  // Settled once the records have what was said while the app was away.
  ready: Promise<void>;
  // Whom the rules name for the main of the page in `slot`, null for the Claude screen, refused for nobody.
  mainAgent(slot: number, projectPath: string): AgentPick | Refused | null;
  newId(): string;
  // The pages' panes changed: every screen draws them again.
  changed(): void;
  // An agent runs in the pane, which had not taken a text for it: `tell` it again.
  agentUp(id: string): void;
  push(id: string, push: AgentPanePush): void;
  // What a Claude screen's hooks say of it (session-requests.ts): its state, with its last message at a stop.
  notify(id: string, state: WorkerState, waiting?: StopWaiting, told?: HookTold): void;
  // Its turn ended by the person's stop, which nobody is told of, and by an error.
  turnOver(id: string): void;
  // After a restart: whether the last words to it were the person's. Before anything else is told of it.
  typedBefore(id: string, isTyped: boolean): void;
  // Its turn was over before the app restarted. A finished one was told then, and a pause was not.
  // `isNew`: a new conversation is in the pane, whatever was told of the one before.
  atRest(id: string, waiting: StopWaiting, lastMessage: string, isNew?: boolean): void;
  ended(id: string, why: string): void;
};

const isWorker = (value: unknown): boolean => isRecord(value) && typeof value.dispatcherPath === 'string'
  && (value.taskName === null || typeof value.taskName === 'string') && readAskingAgent(value.asker) !== null;
const isKept = (value: unknown): value is Kept => isRecord(value) && typeof value.projectPath === 'string' && typeof value.index === 'number'
  && typeof value.directory === 'string' && typeof value.session === 'string' && (value.worker === undefined || isWorker(value.worker)) && (value.startedBy === undefined || typeof value.startedBy === 'string')
  && (value.pick === undefined || isAgentPick(value.pick)) && (value.from === undefined || typeof value.from === 'string') && (value.ruled === undefined || isAgentPick(value.ruled));

const NOT_STARTED = 'The agent has not started. Your first message starts it.';
const NOT_RUNNING = 'its agent no longer runs';
const WORK_LOST = 'its agent no longer runs, nor the work it had left in the background';
const NOT_GIVEN = 'the app closed before its agent had the last message';
const OTHER_CONVERSATION = 'A new conversation began as this was sent, and it went to the one before';
// The first agent that is ready would be one that nobody chose (agents-decision-18).
const IS_CLAUDES: Refused = { refused: 'The rules leave this pane to its Claude screen by now. Start a new conversation with /new to open it' };
const NOT_A_PANE: Refused = { refused: 'No agent is in this pane' };
// Never sent again: the text was let through to an agent that may do less (messages-decision-9).
export const NOT_FOR_IT: Refused = { refused: 'The agent in this pane may do more than the one this was written to' };

// How often an agent in the middle of a turn is said to be alive: a stall is counted in minutes.
const SIGN_EVERY_MS = 30_000;

export function agentPanes(ports: AgentPanePorts) {
  const { store, actions } = ports;
  const live = new Map<string, Kept>();
  const read = ports.kept.read();
  // From before this launch, until their project opens.
  let waiting = Array.isArray(read) ? read.filter(isKept) : [];
  // Sessions on their way up, and why one that no runner heard of did not come up.
  const opening = new Map<string, Promise<Refused | null>>();
  const refusals = new Map<string, string>();
  // By pane, for as long as a text for its agent has not arrived: why.
  const undelivered = new Map<string, string>();
  // The panes a text for their agent is on its way to, once for each.
  const telling: Kept[] = [];
  // The same for a text from anybody, the person and a worker's first task included.
  const giving: Kept[] = [];
  // Brought back, not told of yet, and given no text and no new session since.
  const untold = new Set<Kept>();

  const save = (): void => ports.kept.write([...live.values(), ...waiting]);
  const paneOf = (session: string): string | undefined => [...live].find(([, kept]) => kept.session === session)?.[0];
  // Under a pane's screen key, or a page's slot for its main, as the Claude screens are (screen-key.ts).
  const keptAt = (key: number): Kept | undefined => [...live].find(([id]) => key === sessionKey(id))?.[1];
  // One that was stopped at its question waits for the answer with no agent running.
  function isInTurn(session: string): boolean {
    const { state, reason } = store.session(session) ?? {};
    return isAtWork(state) && reason !== 'question';
  }

  // The last start's reason goes before the one the text was refused with, which can be of an earlier start.
  function refusalOf(id: string, session: string): string | null {
    const refusal = refusals.get(session) ?? undelivered.get(id);
    if (undelivered.has(id)) return `A message for this agent has not arrived yet: ${refusal}`;
    return refusal ?? (store.session(session) === undefined && !opening.has(session) ? NOT_STARTED : null);
  }

  function stateOf(id: string, session: string): AgentPaneState {
    const stored = store.session(session);
    return { session, agent: stored?.agent ?? live.get(id)?.pick?.agent ?? null, isOpening: opening.has(session), isInterrupted: stored?.state === 'interrupted', refused: refusalOf(id, session) };
  }
  const tellState = (id: string, session: string): void => {
    if (live.get(id)?.session === session) ports.push(id, { kind: 'state', ...stateOf(id, session) });
  };

  // The tool calls of each pane's session. Read from the records once, for a turn that began before this launch.
  const callsIn = new Map<string, { session: string; calls: ToolCalls }>();
  function callsOf(id: string, session: string): ToolCalls {
    const known = callsIn.get(id);
    if (known?.session === session) return known.calls;
    const calls: ToolCalls = new Map();
    followCalls(calls, store.lines(session, 0), store.session(session)?.agentSession);
    callsIn.set(id, { session, calls });
    return calls;
  }

  // The panes whose turn is being stopped. What the agent still says before that turn ends is no sign that
  // it goes on, and taken for one it would call off the `continue` that is to follow (turn-failures.ts).
  const stopping = new Set<string>();

  function markAtWork(kept: Kept): void {
    if (kept.isAtWork === true) return;
    kept.isAtWork = true;
    kept.isPaused = false;
    save();
  }

  const signs = new Map<string, number>();
  function atWork(id: string, told?: HookTold): void {
    const kept = live.get(id);
    if (kept === undefined || stopping.has(id)) return;
    signs.set(id, Date.now());
    markAtWork(kept);
    ports.notify(id, 'running', undefined, told);
    // A sign that names no call says that none runs (stall.ts), and a quiet command would pass for an agent that hangs.
    for (const toolStarted of runningIn(callsOf(id, kept.session))) ports.notify(id, 'running', undefined, { toolStarted });
  }
  // Whether there was a turn to end.
  function endWork(id: string, isPaused = false): boolean {
    stopping.delete(id);
    const kept = live.get(id);
    if (kept?.isAtWork !== true) return false;
    kept.isAtWork = false;
    kept.isPaused = isPaused;
    save();
    return true;
  }
  function failed(id: string, why: string): void {
    if (endWork(id)) ports.ended(id, why);
  }
  // `until`: the line that ended the turn. A message that waited for that end is in the records after it.
  // ponytail: reads the whole conversation, about 80 ms at 30,000 lines; ask the store for the last turn if that shows.
  // A main's report goes to nobody, so its conversation, the longest there is, is not read for one.
  const lastSaid = (id: string, session: string, until = Infinity): string => (mainSlotOf(id) !== null ? '' :
    lastMessage(joinedLines(store.lines(session, 0).filter(({ order }) => order <= until)), store.session(session)?.agentSession));
  function tellStop(id: string, session: string, background?: readonly unknown[], until?: number): void {
    const said = lastSaid(id, session, until);
    ports.notify(id, 'done', background && { background: background.length, scheduled: 0 }, said === '' ? {} : { lastMessage: said });
  }

  // Whether it waited on work it left.
  function endPause(kept: Kept | undefined): boolean {
    if (kept?.isPaused !== true) return false;
    kept.isPaused = false;
    save();
    return true;
  }
  // The work ended and did not wake the agent.
  function workOver(id: string, session: string, until?: number): void {
    if (endPause(live.get(id))) tellStop(id, session, [], until);
  }
  function workLost(id: string): void {
    const kept = live.get(id);
    // One not told of yet is told of by tellBack, its last message first.
    if (kept !== undefined && !untold.has(kept) && endPause(kept)) ports.ended(id, WORK_LOST);
  }

  function tellEnd(id: string, session: string, { error, stopped, background }: StateRecord, until?: number): void {
    if (error !== undefined) failed(id, error);
    else if (stopped !== 'cancelled') {
      // It ended by itself after all, so the `continue` that was to follow its stop is called off.
      if (stopping.delete(id)) atWork(id);
      if (endWork(id, background !== undefined && background.length > 0)) tellStop(id, session, background, until);
    }
    else if (endWork(id)) ports.turnOver(id);
  }

  // What the lines say of the turn. A subagent's own state is not the session's.
  function follow(id: string, session: string, lines: SessionLine[]): void {
    const own = store.session(session)?.agentSession;
    const isCallChanged = followCalls(callsOf(id, session), lines, own);
    for (const line of lines) {
      if (line.kind === 'closed') {
        if (line.reason === 'question') continue;
        failed(id, line.detail ?? `the agent ended (${line.reason})`);
        workLost(id);
      } else if (line.kind === 'event' && line.record.kind === 'state' && line.session === own) {
        if (line.record.state === 'running') atWork(id);
        else if (line.record.state === 'idle') {
          const { background } = line.record;
          const kept = live.get(id);
          const wasPaused = kept?.isPaused === true && !untold.has(kept);
          tellEnd(id, session, line.record, line.order);
          if (background?.length === 0) workOver(id, session, line.order);
          // Some of what it waits on can have ended.
          else if (wasPaused && background !== undefined) ports.notify(id, 'done', { background: background.length, scheduled: 0 });
        }
      }
    }
    const isAsked = lines.some((line) => line.kind === 'event' && line.record.kind === 'question');
    if (isAsked && store.openQuestions(session).length > 0) ports.notify(id, 'blocked');
    else if (isInTurn(session) && (isAsked || isCallChanged || Date.now() - (signs.get(id) ?? 0) >= SIGN_EVERY_MS)) atWork(id);
  }

  const giveUndelivered = (id: string): void => { if (undelivered.has(id)) ports.agentUp(id); };

  // The agent is started with the pane, so the screen knows what it can do before anything is said to it.
  function open(id: string, { session, directory, isWorker: isStartedAsWorker, startedBy, pick, from }: Kept): Promise<Refused | null> {
    refusals.delete(session);
    const started = actions.open.call({ folder: directory, session, ...(pick !== undefined && { pick }), ...(from !== undefined && { from }), ...(isStartedAsWorker && { isWorker: true }), ...(startedBy !== undefined && { askedBy: startedBy }) }).then((answer) => {
      opening.delete(session);
      // Once a runner had it, the session says itself why it ended.
      if (isRefused(answer) && store.session(session) === undefined) refusals.set(session, answer.refused);
      // The line over the box is there for as long as the text waits, so it has the reason also of one a runner had.
      if (isRefused(answer) && live.get(id)?.session === session && undelivered.has(id)) undelivered.set(id, answer.refused);
      tellState(id, session);
      return isRefused(answer) ? answer : null;
    });
    opening.set(session, started);
    tellState(id, session);
    return started;
  }

  // Puts a new session in the pane.
  function begin(id: string, kept: Kept): Promise<Refused | null> {
    const slot = mainSlotOf(id);
    // Here, as a message to a main that never opened also begins one, by the rules as they are by then.
    const ruled = slot === null ? null : ports.mainAgent(slot, kept.projectPath);
    // An agent the person picked is held by the rules where it starts (pickedChoice).
    const named = slot !== null && ruled === null ? IS_CLAUDES : ruled;
    const refused = kept.pick === undefined && isRefused(named) ? named : null;
    kept.ruled = isRefused(ruled) ? undefined : ruled ?? undefined;
    kept.session = ports.newId();
    kept.givenAt = 0;
    save();
    if (refused === null) return open(id, kept);
    refusals.set(kept.session, refused.refused);
    tellState(id, kept.session);
    return Promise.resolve(refused);
  }

  // It may not run, and then there is nothing to stop.
  const letGo = ({ session }: Kept): void => { void actions.stop.call({ session }); };

  // One its agent never opened has nothing to go on with, so a message to it is the first of a new one.
  const hasOpened = (session: string): boolean => store.session(session)?.agentSession != null;

  // Settled once the pane's session is open, which starts another when it never was. A start that began
  // after this was asked is the answer to it, so of the many that wait only the first begins one.
  async function whenOpen(id: string, kept: Kept): Promise<Refused | null> {
    await opening.get(kept.session);
    while (live.get(id) === kept) {
      if (hasOpened(kept.session)) return null;
      const coming = opening.get(kept.session) ?? begin(id, kept);
      const { session } = kept;
      const refused = await coming;
      if (live.get(id) === kept && kept.session === session) return refused;
    }
    return NOT_A_PANE;
  }

  function markGiven(kept: Kept): void {
    kept.givenAt = store.session(kept.session)?.copied ?? 0;
    save();
  }

  // Whether a text let through to the session `writtenFor` may go to this one. One with no records is a worker
  // that never came up, and the next in its pane is held to the same asker.
  function isFor(session: string, writtenFor: string | undefined): boolean {
    const before = writtenFor === undefined || writtenFor === session ? undefined : store.session(writtenFor);
    if (before === undefined) return true;
    const now = store.session(session);
    return now !== undefined && doesNoMore(heldAs(now), { role: before.role, ...heldAs(before) });
  }

  // `forWhoever`: a text for the agent in the pane, whichever that is by now, `writtenFor` as in isFor. What the person writes is
  // for the conversation they see.
  async function sendTo(id: string, content: unknown, forWhoever?: ForWhoever): Promise<Refused | null> {
    const kept = live.get(id);
    if (kept === undefined) return NOT_A_PANE;
    await ports.ready;
    const notOpen = await whenOpen(id, kept);
    if (notOpen !== null) return notOpen;
    // Not before: the rights of one still on its way up are not known.
    if (!isFor(kept.session, forWhoever?.writtenFor)) {
      giveUndelivered(id);
      return NOT_FOR_IT;
    }
    // Again, as the records may have got only now what was said while the app was closed.
    markGiven(kept);
    const { session } = kept;
    const answer = await actions.send.call({ session, content });
    const isReplaced = live.get(id) === kept && kept.session !== session;
    if (isRefused(answer)) return forWhoever && isReplaced && hasOpened(kept.session) ? sendTo(id, content, forWhoever) : answer;
    // The agent that took it was stopped for the new conversation, so nobody works on it.
    if (isReplaced) return forWhoever ? sendTo(id, content, forWhoever) : { refused: OTHER_CONVERSATION };
    if (refusals.delete(session)) tellState(id, session);
    giveUndelivered(id);
    return null;
  }

  // It is at work from here, so one that cannot start is told of. `told` says whose words they are.
  async function give(id: string, content: unknown, told: HookTold, forWhoever?: ForWhoever): Promise<Refused | null> {
    stopping.delete(id);
    const kept = live.get(id);
    if (kept === undefined) return NOT_A_PANE;
    untold.delete(kept);
    kept.isTyped = told.handed !== true;
    markGiven(kept);
    atWork(id, told);
    giving.push(kept);
    const refused = await sendTo(id, content, forWhoever).finally(() => giving.splice(giving.indexOf(kept), 1));
    // No turn began, and nobody has to hear of it as an agent that failed.
    if (refused === NOT_FOR_IT) {
      if (!isInTurn(kept.session) && endWork(id)) ports.turnOver(id);
    } else if (refused !== null) failed(id, refused.refused);
    return refused;
  }
  // From a main, another session or the app.
  const hand = (id: string, text: string, writtenFor?: string): Promise<Refused | null> => give(id, [{ type: 'text', text }], { promptSource: 'sdk', handed: true }, { writtenFor });

  // What a pane that is back does now, as the app has heard nothing of it since its restart.
  function tellBack(id: string, kept: Kept, isGiven: boolean): void {
    const { session } = kept;
    const stored = store.session(session);
    ports.typedBefore(id, kept.isTyped === true);
    if (isAtWork(stored?.state) && store.openQuestions(session).length > 0) return ports.notify(id, 'blocked');
    if (isInTurn(session)) return atWork(id);
    // Its turn is still to begin, so the end in the records is not that turn's.
    if (isGiven) return;
    const isRunning = stored !== undefined && stored.state !== 'interrupted' && stored.state !== 'closed';
    const last = store.lastState(session, kept.isAtWork === true ? kept.givenAt : undefined);
    const end = last?.state === 'idle' ? last : undefined;
    if (kept.isPaused === true && end?.background?.length === 0) return workOver(id, session);
    if (kept.isAtWork !== true || (end?.stopped === 'cancelled' && end.error === undefined)) {
      endWork(id);
      const left = end?.error === undefined && (isRunning || kept.isPaused === true) ? end?.background?.length ?? 0 : 0;
      ports.atRest(id, { background: left, scheduled: 0 }, lastSaid(id, session));
    }
    else if (end !== undefined) tellEnd(id, session, end);
    else {
      // Why the agent stopped is of a run before the text, or says only that it had nothing to do.
      const isUnheard = isRunning || stored?.reason === 'finished' || (stored?.copied ?? 0) === kept.givenAt;
      failed(id, isUnheard ? NOT_GIVEN : stored?.reason ?? NOT_RUNNING);
    }
    // After what the turn came to, which this is told with.
    if (!isRunning) workLost(id);
  }

  // The agent is stopped, and its pane is free.
  function drop(id: string): void {
    const kept = live.get(id);
    if (kept === undefined) return;
    live.delete(id);
    undelivered.delete(id);
    callsIn.delete(id);
    stopping.delete(id);
    untold.delete(kept);
    save();
    letGo(kept);
  }

  // The conversation there is stays in the records. With `pick`, for a chat nothing was said in yet, it is the
  // same chat on another agent, so what it goes on from stays.
  function startAgain(id: string, pick?: AgentPick): Refused | null {
    const kept = live.get(id);
    if (kept === undefined) return NOT_A_PANE;
    if (isInTurn(kept.session)) return { refused: 'The agent is at work. Stop its turn before you start a new conversation.' };
    letGo(kept);
    untold.delete(kept);
    kept.pick = pick;
    if (pick === undefined) kept.from = undefined;
    // A text on its way goes to the new conversation, or is told of as refused, so the pane stays at work.
    if (!giving.includes(kept)) {
      kept.isAtWork = false;
      kept.isPaused = false;
      ports.atRest(id, { background: 0, scheduled: 0 }, '', true);
    }
    void begin(id, kept);
    return null;
  }

  // Whether a main goes by the rules' agent still: nothing was said to it, and the person picked none.
  const isUnused = (kept: Kept): boolean => kept.pick === undefined && !store.isBegun(kept.session);

  function start(id: string, projectPath: string, directory: string, work?: AgentWork, goesOn?: Pick<Kept, 'pick' | 'from'>): void {
    const before = live.get(id);
    if (before !== undefined) letGo(before);
    const kept: Kept = { projectPath, index: paneFromId(id).index, directory, session: '', ...(work?.pick && { pick: work.pick }), ...goesOn };
    if (work !== undefined) {
      const { dispatcherPath, taskName, asker } = work;
      kept.worker = { dispatcherPath, taskName, asker };
      kept.isWorker = true;
      kept.startedBy = asker?.session;
    }
    live.set(id, kept);
    void begin(id, kept);
    if (work !== undefined) void hand(id, work.prompt);
    ports.changed();
  }

  // Puts kept sessions back in the panes they were in. An agent starts again when it is told something.
  function bringBack(slot: number, isBack: (kept: Kept) => boolean): Kept[] {
    const back = waiting.filter(isBack).map((kept) => ({ ...kept }));
    waiting = waiting.filter((kept) => !isBack(kept));
    for (const kept of back) {
      live.set(terminalId(slot, kept.index), kept);
      untold.add(kept);
    }
    // Once its pane is open again and the records have what was said meanwhile.
    void ports.ready.then(() => back.forEach((kept) => {
      const id = terminalId(slot, kept.index);
      const isGiven = !untold.delete(kept);
      if (live.get(id) === kept) tellBack(id, kept, isGiven);
    }));
    return back;
  }

  const isMainOf = (projectPath: string) => (kept: Kept): boolean => kept.projectPath === projectPath && kept.index === MAIN_INDEX;

  // What a chat on another agent needs to go on from the one in the pane, which stays as it is. Not in the
  // middle of a turn: the new one would get half an answer, and two agents would work in the folder.
  function goOnFrom(id: string): { projectPath: string; directory: string; from: string } | Refused {
    const kept = live.get(id);
    if (kept === undefined) return NOT_A_PANE;
    if (isInTurn(kept.session)) return { refused: 'The agent is at work. Stop its turn before you go on with another agent.' };
    const { projectPath, directory, session } = kept;
    return { projectPath, directory, from: session };
  }

  return {
    // `work` is a worker's; without it the pane waits for what the person types. `goesOn` is a chat's that goes on
    // from another on the agent picked for it.
    start,
    has: (id: string): boolean => live.has(id),
    // Also while its project is closed.
    keeps: (session: string): boolean => [...live.values(), ...waiting].some((kept) => kept.session === session),
    ids: (): string[] => [...live.keys()],
    folder: (id: string): string | undefined => live.get(id)?.directory,
    // Where the agent under the screen key gets its messages.
    addressOf(key: number): { project: string; place: number } | null {
      const kept = keptAt(key);
      return kept === undefined ? null : { project: kept.projectPath, place: kept.index };
    },
    directoryOf: (key: number): string | undefined => keptAt(key)?.directory,
    // Undefined for a pane with no agent of the runner's in it.
    working(id: string): boolean | undefined {
      const kept = live.get(id);
      return kept && (opening.has(kept.session) || isInTurn(kept.session));
    },
    async read(id: string): Promise<AgentPaneRead | Refused> {
      await ports.ready;
      const kept = live.get(id);
      if (kept === undefined) return NOT_A_PANE;
      const { session } = kept;
      return { ...stateOf(id, session), lines: joinedLines(store.lines(session, 0)) };
    },
    // The person's own words.
    send: (id: string, content: unknown): Promise<Refused | null> => give(id, content, { promptSource: 'user' }),
    // Its turn is stopped, as the person would. Whether an agent of the runner's is in the pane.
    cancel(id: string): boolean {
      const kept = live.get(id);
      if (kept === undefined) return false;
      if (isInTurn(kept.session)) stopping.add(id);
      void actions.cancel.call({ session: kept.session });
      return true;
    },
    goOnFrom,
    startAgain,
    // Another agent for the pane. A chat that has begun is left as it is, for the person to be asked first, and
    // that is decided here: a screen that could not read the conversation would take it for a new one.
    pickAgent(id: string, pick: AgentPick): Refused | { isBegun: true } | null {
      const before = goOnFrom(id);
      if (isRefused(before)) return before;
      return store.isBegun(before.from) ? { isBegun: true } : startAgain(id, pick);
    },
    // Text another session or the app has for whoever is in the pane. Undefined when that is no agent of the runner's.
    tell(id: string, text: string, writtenFor?: string): Promise<Refused | null> | undefined {
      const kept = live.get(id);
      if (kept === undefined) return undefined;
      telling.push(kept);
      return hand(id, text, writtenFor).finally(() => telling.splice(telling.indexOf(kept), 1)).then((refused) => {
        if (live.get(id) !== kept) return refused;
        // Nobody in front of the screen asked for it, so the screen says that it waits.
        if (refused !== null && refused !== NOT_FOR_IT) undelivered.set(id, refused.refused);
        else if (!undelivered.delete(id)) return refused;
        tellState(id, kept.session);
        return refused;
      });
    },
    // The session in the pane, and the pane of one.
    sessionIn: (id: string): string | undefined => live.get(id)?.session,
    paneOf,
    // Who hears of the worker in the pane: the agent that started it or handed it work last. Undefined when
    // that is its page's main.
    askerOf: (id: string): AskingAgent | undefined => live.get(id)?.worker?.asker,
    handTo(id: string, dispatcherPath: string, asker?: AskingAgent): void {
      const kept = live.get(id);
      if (kept === undefined) return;
      kept.worker = { taskName: kept.worker?.taskName ?? null, dispatcherPath, ...(asker && { asker }) };
      save();
    },
    // `name` as the agent has it. Undefined when no agent of the runner's is in the pane.
    async chooseModel(id: string, name: string): Promise<{ output: string } | Refused | undefined> {
      const kept = live.get(id);
      if (kept === undefined) return undefined;
      await ports.ready;
      while (opening.has(kept.session)) await opening.get(kept.session);
      if (live.get(id) !== kept) return NOT_A_PANE;
      const { session } = kept;
      return hasOpened(session) ? actions.choose.call({ session, option: 'model', value: name }) : { refused: NOT_STARTED };
    },
    // The pane closed: its agent goes with it.
    drop,
    // The main of the page in `slot`, back on the session it had when the rules still name whom they named for it
    // (`ruled`), or the person picked its agent. Else, and with `isNew`, on a new one. A mistake in the rules
    // (refused) is told over the conversation there was, which goes on as it was held (agents-decision-19).
    openMain(slot: number, projectPath: string, ruled: AgentPick | Refused, isNew = false): void {
      const isMain = isMainOf(projectPath);
      const goesOn = ({ pick, ruled: before }: Kept): boolean => pick !== undefined || isRefused(ruled) || (before?.agent === ruled.agent && before.model === ruled.model);
      if (isNew || !waiting.some((kept) => isMain(kept) && goesOn(kept))) {
        // After a restart its runner can still be at work on it.
        waiting.filter(isMain).forEach(letGo);
        waiting = waiting.filter((kept) => !isMain(kept));
        return start(terminalId(slot, MAIN_INDEX), projectPath, projectPath);
      }
      const [back] = bringBack(slot, isMain);
      if (isRefused(ruled)) refusals.set(back.session, ruled.refused);
      ports.changed();
    },
    // The project's page opens with a Claude screen, beside which what its main was before a restart would go on
    // in the same folder. The conversation is kept, for when the rules name its agent again.
    stopKeptMain(projectPath: string): void {
      for (const kept of waiting.filter(isMainOf(projectPath))) {
        letGo(kept);
        kept.isAtWork = false;
        kept.isPaused = false;
      }
      save();
    },
    // Its page closed, or shows a main of another kind now. `isOver`: it is not there for the next open.
    leaveMain(slot: number, isOver = false): void {
      const id = terminalId(slot, MAIN_INDEX);
      const kept = live.get(id);
      if (kept === undefined) return;
      if (!isOver) waiting.push({ ...kept, isAtWork: false, isPaused: false });
      drop(id);
      ports.atRest(id, { background: 0, scheduled: 0 }, '', true);
      ports.changed();
    },
    isMainUnused(slot: number): boolean {
      const kept = live.get(terminalId(slot, MAIN_INDEX));
      return kept !== undefined && isUnused(kept);
    },
    // Whether something was said to it, also where the person picked its agent.
    isMainBegun(slot: number): boolean {
      const kept = live.get(terminalId(slot, MAIN_INDEX));
      return kept !== undefined && store.isBegun(kept.session);
    },
    // The folder is gone, and its agents go with it: another worktree can be made there, and one left behind
    // would work beside it.
    closeIn(folder: string): void {
      const inside = [...live].filter(([, kept]) => isInside(kept.directory, folder)).map(([id]) => id);
      inside.forEach(drop);
      if (inside.length > 0) ports.changed();
    },
    // The project opened in `slot`: its workers' panes, back on the sessions they had. Its main is openMain's.
    comeBack(slot: number, projectPath: string): { index: number; directory: string; session: string; dispatcherPath: string | null; taskName: string | null }[] {
      return bringBack(slot, (kept) => kept.projectPath === projectPath && kept.index !== MAIN_INDEX)
        .map(({ index, directory, session, worker }) => ({ index, directory, session, dispatcherPath: worker?.dispatcherPath ?? null, taskName: worker?.taskName ?? null }));
    },
    // What the records have since (agentStore's follower).
    said(session: string, lines: SessionLine[]): void {
      const id = paneOf(session);
      if (id === undefined) {
        // Its project is not open yet, and main has heard nothing of this turn (tellBack).
        const kept = waiting.find((each) => each.session === session);
        const own = store.session(session)?.agentSession;
        const isBegun = lines.some((line) => line.kind === 'event' && line.record.kind === 'state' && line.record.state === 'running' && line.session === own);
        if (kept !== undefined && isBegun) markAtWork(kept);
        return;
      }
      ports.push(id, { kind: 'lines', session, lines });
      follow(id, session, lines);
      // One on its way gives the rest once it is through. Given here as well, an agent that ends each time it
      // opens would be started for ever, by one text after the other.
      const kept = live.get(id);
      if (kept !== undefined && !telling.includes(kept) && lines.some((line) => line.kind === 'opened')) giveUndelivered(id);
    },
    interrupted(session: string): void {
      const id = paneOf(session);
      if (id === undefined) return;
      tellState(id, session);
      failed(id, NOT_RUNNING);
      workLost(id);
    },
  };
}
export type AgentPanes = ReturnType<typeof agentPanes>;
