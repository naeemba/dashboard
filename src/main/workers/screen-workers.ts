import type { HookCallbackMatcher, Options } from '@anthropic-ai/claude-agent-sdk';
import type { WorkerState } from '../../shared/app/bridge';
import type { ChatEvent } from '../../shared/chat/chat-transcript';
import { isRecord } from '../../shared/app/is-record';
import { isFilledTextOrNull } from '../actions/input';
import { MAIN_INDEX, paneFromId, terminalId } from '../../shared/panes/terminals';
import { screenKey } from '../../shared/workers/screen-key';
import { choicePreferences, workerChoiceOf, type WorkerChoice } from '../../shared/workers/worker-choice';
import type { StopWaiting } from '../../shared/workers/worker-roster';
import type { KeptValue } from '../records/state';
import type { ScreenSession } from '../chat/chat-sessions';
import type { Address } from '../messages/message-store';
import { hookTold, stopWaiting, type HookTold } from './session-cli';
import type { ScreenHost } from './screen-host-client';
import { screenOwner } from './screen-owner';
import type { TurnBack } from './turns-back';

// Worker panes run as Claude screens (`pane run`, off Windows). The pane keeps its shell, hidden, and the
// renderer draws a Claude screen over it, run by chat-sessions.ts under the pane's screen key the way a
// page's main runs under its slot. Its turns are reported by the session's own hooks, called in this
// process, where a terminal worker's run `session notify`: the Stop hook's input says what the session
// still waits on, as PR #211 reads it from stdin. A question waiting on you is the screen's own ask.
//
// Each one is kept in the records by project and pane number, so a restart opens the pane
// again on the same conversation, as main's worker, once its project opens. A screen opened by hand
// with New Claude is saved the same way with no dispatcher, and comes back as yours (screen-owner.ts).

// `prompt` is the first message, or null for New Claude, which starts nothing until you type. `resume`
// is whether `session` is a conversation carried on (the drawer's resume) rather than a new one.
// `choice` is the model, effort and mode it starts on (worker-choice.ts). `taskName` is what main called
// the pane (paneTaskLabel), saved so a restart names a worker with no card as it was named before.
export type ScreenStart = { session: string; resume: boolean; name: string; prompt: string | null; choice: WorkerChoice; taskName: string | null };

// `started` is whether the session has written its conversation, so a restart resumes it rather than
// starting it fresh. One from before it was saved names none, and was resumed then too.
// `dispatcherPath` is null for a screen opened by hand. `choice` is what it started on, so a restart starts
// it on the same model; one from before it was saved names none.
type Saved = {
  projectPath: string; index: number; directory: string; session: string; name: string;
  dispatcherPath: string | null; cardId: string | null; started?: boolean; choice?: WorkerChoice; taskName?: string | null;
};

// What chat-sessions runs it on, beside what is saved of it and whether its last turn has ended.
type Worker = ScreenSession & { saved: Saved; done: boolean };

export type ScreenPorts = {
  kept: KeptValue;
  // The pages' panes changed: every screen redraws them, this one now drawn as a Claude screen.
  changed(): void;
  // A message into the session under the key, which starts it, from the session `from`, null for the app.
  tell(key: number, text: string, from: Address | null): void;
  // Whether something the app or a session said to the worker is still owed it.
  owed(key: number): boolean;
  // The worker's session did not outlive the app: what it never said it took is owed it again.
  sessionLost(key: number): void;
  // What was still on its way to a worker that sat here before.
  forgetMail(id: string): void;
  stop(key: number): void;
  // Starts the session under the key, which takes up one the screen host kept.
  start(key: number): void;
  // Where the sessions run, and which ones it kept through the restart (screen-host-client.ts).
  host: ScreenHost;
  // The scope a session the host kept runs in, for the pane's close to stop.
  screenScope(id: string, unit: string): void;
  notify(id: string, state: WorkerState, waiting?: StopWaiting, told?: HookTold): void;
  // The worker's session ended at work with an error, which chat-sessions.ts has already said was
  // memory when the kernel killed it (session-requests.ts's ended).
  ended(id: string, why: string): void;
  // The worker's turn ended, whatever ended it: an interrupt runs no Stop hook (watchdog.ts).
  turnOver(id: string): void;
  // A new conversation id for the project, in the session index the drawer lists as a screen's.
  newSession(projectPath: string, directory: string, card: string | null, kind: 'screen'): string;
  // A conversation picked in a screen's /resume, which the next resume of it opens on a screen.
  ranAs(session: string, kind: 'screen'): void;
};

// What a screen event says about its worker: a question waiting on you, the question gone, the
// session's conversation written, which is what a later start resumes rather than starts fresh, or its
// turn over. The Stop hook does not run for a turn you interrupt or a session that dies, and the SDK's
// result and the session's end come either way; they end the turn without telling main anything,
// except an end with an error (observe).
export function screenSignal(event: ChatEvent): WorkerState | 'started' | 'turn-over' | null {
  if (event.kind === 'ask') return 'blocked';
  if (event.kind === 'ask-gone') return 'running';
  if (event.kind === 'ended') return 'turn-over';
  if (event.kind !== 'message') return null;
  if (event.message.type === 'result') return 'turn-over';
  if (event.message.type === 'system' && event.message.subtype === 'init') return 'started';
  return null;
}

// Nothing saved, or not what this app wrote, is nobody to bring back.
export function savedScreens(read: unknown): Saved[] {
  return Array.isArray(read) ? read.filter((each): each is Saved => (
    isRecord(each) && typeof each.projectPath === 'string' && typeof each.index === 'number'
    && typeof each.directory === 'string' && typeof each.session === 'string' && typeof each.name === 'string'
    && screenOwner(each.dispatcherPath) !== undefined && (each.cardId === null || typeof each.cardId === 'string')
    && (each.started === undefined || typeof each.started === 'boolean')
    && workerChoiceOf(each.choice) !== undefined
    && (each.taskName === undefined || isFilledTextOrNull(each.taskName))
  )) : [];
}

export function screenWorkers(ports: ScreenPorts) {
  const live = new Map<string, Worker>();
  // The same workers by screen key, which every chat event and request names.
  const byKey = new Map<number, Worker>();
  // Saved by a run before this launch, until its project opens.
  let waiting = savedScreens(ports.kept.read());

  function save(): void {
    ports.kept.write([...[...live.values()].map((worker) => worker.saved), ...waiting]);
  }

  // The worker's hooks, beside whatever the user's settings hold, saying what a terminal worker's
  // workerSettings hooks say. A permission prompt is the screen's ask, which screenSignal reads.
  function report(id: string, state: WorkerState, waiting?: StopWaiting, told?: HookTold): void {
    const worker = live.get(id);
    if (worker) worker.done = state === 'done';
    ports.notify(id, state, waiting, told);
  }

  // Heard only while the pane is still this worker's (`saved` is one per worker): a hook of one released
  // a moment ago, landing after the next worker started at the same number, would read as that one's stop.
  function hooks(id: string, saved: Saved): Options['hooks'] {
    const mine = () => live.get(id)?.saved === saved;
    const reporting = (state: WorkerState): HookCallbackMatcher[] => [{ hooks: [async (input) => {
      if (mine()) report(id, state, undefined, hookTold(input));
      return {};
    }] }];
    return {
      Stop: [{ hooks: [async (input) => {
        if (mine()) report(id, 'done', stopWaiting(input), hookTold(input));
        return {};
      }] }],
      UserPromptSubmit: reporting('running'),
      PreToolUse: reporting('running'),
      PostToolUse: reporting('running'),
      PostToolUseFailure: reporting('running'),
    };
  }

  // One brought back after a restart had its turn ended by the restart, unless the screen host kept it
  // in the middle of one.
  function add(id: string, saved: Saved, back: boolean): void {
    const resume = saved.started ?? back;
    const done = back && ports.host.kept(saved.session)?.busy !== true;
    const worker: Worker = {
      session: saved.session, name: saved.name, resume, hooks: hooks(id, saved), id, projectPath: saved.projectPath, saved, done,
      preferences: saved.choice === undefined ? {} : choicePreferences(saved.choice),
      owner: screenOwner(saved.dispatcherPath) ?? 'main',
      // A screen opened by hand going on in another conversation, or a new one, which a restart resumes.
      carryOnIn(session) {
        if (session !== null) ports.ranAs(session, 'screen');
        worker.session = session ?? ports.newSession(saved.projectPath, saved.directory, saved.cardId, 'screen');
        worker.resume = session !== null;
        saved.session = worker.session;
        saved.started = worker.resume;
        save();
      },
    };
    live.set(id, worker);
    byKey.set(screenKey(id), worker);
  }

  // Whether there was one to stop. The caller saves. What was on its way to it goes with it, or the next
  // worker in the pane would be given it.
  function forget(id: string): boolean {
    ports.forgetMail(id);
    if (!live.delete(id)) return false;
    byKey.delete(screenKey(id));
    ports.stop(screenKey(id));
    return true;
  }

  function drop(id: string): void {
    if (forget(id)) save();
  }

  return {
    host: ports.host,
    // A worker screen: main's, a card's agent, or one of yours (New Claude, `dispatcherPath` null and
    // no prompt). Only pane.dispatch calls it (workers-decision-8). One already in the pane is stopped
    // first: left, its session would take the new worker's prompt, and its own turn would go on.
    start(id: string, projectPath: string, directory: string, screen: ScreenStart, cardId: string | null, dispatcherPath: string | null): void {
      const { index } = paneFromId(id);
      forget(id);
      add(id, { projectPath, index, directory, session: screen.session, name: screen.name, dispatcherPath, cardId, started: screen.resume, choice: screen.choice, taskName: screen.taskName }, false);
      save();
      // Drawn first, so the screen is there for the prompt to land on.
      ports.changed();
      if (screen.prompt !== null) ports.tell(screenKey(id), screen.prompt, dispatcherPath === null ? null : { project: dispatcherPath, place: MAIN_INDEX });
    },
    has: (id: string): boolean => live.has(id),
    // `pane send` to a worker screen: the text as its next prompt. False for a pane that is not one.
    // A sent prompt puts the worker back at work, so a session that then fails to start is reported.
    send(id: string, text: string, from: Address | null): boolean {
      const worker = live.get(id);
      if (!worker) return false;
      worker.done = false;
      ports.tell(screenKey(id), text, from);
      return true;
    },
    // Whether the worker is at work, for a sweep that would take its worktree: until its turn ends.
    // Undefined for a pane that is not a worker screen.
    working(id: string): boolean | undefined {
      const worker = live.get(id);
      return worker && !worker.done;
    },
    ids: (): string[] => [...live.keys()],
    // The pane whose screen runs this conversation, which nothing else running Claude can see.
    paneRunning: (session: string): string | undefined => [...live.values()].find((worker) => worker.session === session)?.id,
    directoryOf: (key: number): string | undefined => byKey.get(key)?.saved.directory,
    // Where the worker works, which is not where the hidden shell under it stands.
    folder: (id: string): string | undefined => live.get(id)?.saved.directory,
    session: (key: number): ScreenSession | undefined => byKey.get(key),
    // The pane a worker screen's session runs under this key, or undefined for a page's main.
    paneOf: (key: number): string | undefined => byKey.get(key)?.id,
    // Called on every event of every session, a streamed token included, so the cheap test goes first.
    observe(key: number, event: ChatEvent): void {
      const signal = screenSignal(event);
      const worker = signal && byKey.get(key);
      if (!worker) return;
      if (signal === 'turn-over') {
        const atWork = !worker.done;
        worker.done = true;
        ports.turnOver(worker.id);
        // A session that failed at work, a start the screen host refused among them, ran no Stop hook and
        // took no prompt: main is told it stopped, and why, or it waits on a report that never comes. A
        // finished worker already reported, so the host dying under it says nothing more.
        if (atWork && event.kind === 'ended' && event.error !== null) ports.ended(worker.id, event.error);
      } else if (signal !== 'started') report(worker.id, signal);
      else if (!worker.resume) {
        worker.resume = true;
        worker.saved.started = true;
        save();
      }
    },
    // The pane closed or released: the session goes with it.
    drop,
    // The worktree working in `directory` removed: each screen in it goes with the folder.
    closeIn(directory: string): void {
      const gone = [...live.values()].filter((worker) => worker.saved.directory === directory);
      for (const worker of gone) drop(worker.id);
      if (gone.length > 0) ports.changed();
    },
    // The project opened in `slot`: the workers saved for it, back under this slot's pane ids, each to
    // be opened again as main's worker, or as yours for one with no dispatcher. Their sessions start
    // when shown or told something, except one the screen host kept, taken up at once so what it did
    // while the app was away is heard, and one a message is still owed. Each says what is known of its turn.
    comeBack(slot: number, projectPath: string): (Saved & { turn: TurnBack })[] {
      const mine = waiting.filter((saved) => saved.projectPath === projectPath);
      waiting = waiting.filter((saved) => saved.projectPath !== projectPath);
      const back = mine.map((saved) => {
        const id = terminalId(slot, saved.index);
        add(id, saved, true);
        const kept = ports.host.kept(saved.session);
        // Now rather than once the session is taken up: the pane can be closed before then.
        if (kept?.unit) ports.screenScope(id, kept.unit);
        if (kept === undefined) ports.sessionLost(screenKey(id));
        if (kept !== undefined || ports.owed(screenKey(id))) ports.start(screenKey(id));
        const turn: TurnBack = kept === undefined ? 'lost' : kept.busy ? 'going' : 'over';
        return { ...saved, turn };
      });
      if (back.length > 0) save();
      return back;
    },
  };
}
