import type { AgentPanePush, AgentPaneRead, AgentPaneState, PaneMark, Refused } from '../../shared/app/bridge';
import { isAtWork } from '../../shared/agents/agent-record';
import type { SessionLine } from '../../shared/agents/session-line';
import { isRecord } from '../../shared/app/is-record';
import { terminalId, paneFromId } from '../../shared/panes/terminals';
import { screenKey } from '../../shared/workers/screen-key';
import { isRefused } from '../actions/action';
import type { AgentActions } from '../actions/agent/agent-actions';
import type { KeptValue } from '../records/state';
import type { AgentStore } from './agent-store';
import { joinedLines } from './joined-lines';

// Panes that hold a session of the runner's (docs/agents/README.md#the-screen). As under a Claude screen, the
// pane keeps its shell, hidden, and the renderer draws the session over it. Which session is in which pane
// is kept in the records, so a restart opens it on the same one, and everything that was said comes from there.

// One object for as long as the pane is there, whichever session it holds: whoever waited can tell by it
// that the pane closed meanwhile, also when the next one has its id.
type Kept = { projectPath: string; index: number; directory: string; session: string };

export type AgentPanePorts = {
  kept: KeptValue;
  store: Pick<AgentStore, 'session' | 'lines' | 'openQuestions'>;
  actions: Pick<AgentActions, 'open' | 'send' | 'stop' | 'choose'>;
  // Settled once the records have what was said while the app was away.
  ready: Promise<void>;
  newId(): string;
  // The pages' panes changed: every screen draws them again.
  changed(): void;
  // An agent runs in the pane, which had not taken a text for it: `tell` it again.
  agentUp(id: string): void;
  push(id: string, push: AgentPanePush): void;
  mark(id: string, state: PaneMark): void;
};

const isKept = (value: unknown): value is Kept => isRecord(value) && typeof value.projectPath === 'string' && typeof value.index === 'number'
  && typeof value.directory === 'string' && typeof value.session === 'string';

const NOT_STARTED = 'The agent has not started. Your first message starts it.';
const NOT_A_PANE: Refused = { refused: 'No agent is in this pane' };

// Whether the line can change the pane's mark. A subagent's own state is not the session's.
const isMarking = (line: SessionLine, own: string | null | undefined): boolean =>
  line.kind === 'event' && (line.record.kind === 'question' || (line.record.kind === 'state' && line.session === own));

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

  const save = (): void => ports.kept.write([...live.values(), ...waiting]);
  const paneOf = (session: string): string | undefined => [...live].find(([, kept]) => kept.session === session)?.[0];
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
    return { session, isOpening: opening.has(session), isInterrupted: store.session(session)?.state === 'interrupted', refused: refusalOf(id, session) };
  }
  const tellState = (id: string, session: string): void => {
    if (live.get(id)?.session === session) ports.push(id, { kind: 'state', ...stateOf(id, session) });
  };

  const giveUndelivered = (id: string): void => { if (undelivered.has(id)) ports.agentUp(id); };

  // A question waits on the person, and a turn that ended is there to read.
  function mark(id: string, session: string): void {
    ports.mark(id, store.openQuestions(session).length > 0 ? 'blocked' : isInTurn(session) ? 'running' : 'done');
  }

  // The agent is started with the pane, so the screen knows what it can do before anything is said to it.
  function open(id: string, { session, directory }: Kept): Promise<Refused | null> {
    refusals.delete(session);
    const started = actions.open.call({ folder: directory, session }).then((answer) => {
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
    kept.session = ports.newId();
    save();
    return open(id, kept);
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

  // `isForWhoever`: a text for the agent in the pane, whichever that is by now. What the person writes is
  // for the conversation they see.
  async function send(id: string, content: unknown, isForWhoever = false): Promise<Refused | null> {
    const kept = live.get(id);
    if (kept === undefined) return NOT_A_PANE;
    await ports.ready;
    const notOpen = await whenOpen(id, kept);
    if (notOpen !== null) return notOpen;
    const { session } = kept;
    const answer = await actions.send.call({ session, content });
    if (isRefused(answer)) {
      const isReplaced = live.get(id) === kept && kept.session !== session && hasOpened(kept.session);
      return isForWhoever && isReplaced ? send(id, content, true) : answer;
    }
    if (refusals.delete(session)) tellState(id, session);
    giveUndelivered(id);
    return null;
  }

  return {
    start(id: string, projectPath: string, directory: string): void {
      const before = live.get(id);
      if (before !== undefined) letGo(before);
      const kept = { projectPath, index: paneFromId(id).index, directory, session: '' };
      live.set(id, kept);
      void begin(id, kept);
      ports.changed();
    },
    has: (id: string): boolean => live.has(id),
    ids: (): string[] => [...live.keys()],
    folder: (id: string): string | undefined => live.get(id)?.directory,
    directoryOf: (key: number): string | undefined => [...live].find(([id]) => screenKey(id) === key)?.[1].directory,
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
    send: (id: string, content: unknown): Promise<Refused | null> => send(id, content),
    // The conversation there is stays in the records.
    startAgain(id: string): Refused | null {
      const kept = live.get(id);
      if (kept === undefined) return NOT_A_PANE;
      if (isInTurn(kept.session)) return { refused: 'The agent is at work. Stop its turn before you start a new conversation.' };
      letGo(kept);
      void begin(id, kept);
      return null;
    },
    // Text another session or the app has for whoever is in the pane. Undefined when that is no agent of the runner's.
    tell(id: string, text: string): Promise<Refused | null> | undefined {
      const kept = live.get(id);
      if (kept === undefined) return undefined;
      telling.push(kept);
      return send(id, [{ type: 'text', text }], true).finally(() => telling.splice(telling.indexOf(kept), 1)).then((refused) => {
        if (live.get(id) !== kept) return refused;
        // Nobody in front of the screen asked for it, so the screen says that it waits.
        if (refused !== null) undelivered.set(id, refused.refused);
        else if (!undelivered.delete(id)) return null;
        tellState(id, kept.session);
        return refused;
      });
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
    drop(id: string): void {
      const kept = live.get(id);
      if (kept === undefined) return;
      live.delete(id);
      undelivered.delete(id);
      save();
      letGo(kept);
    },
    // The project opened in `slot`: its panes, back on the sessions they had. An agent starts again when it is
    // told something.
    comeBack(slot: number, projectPath: string): { index: number; directory: string; session: string; dispatcherPath: null }[] {
      const back = waiting.filter((kept) => kept.projectPath === projectPath);
      waiting = waiting.filter((kept) => kept.projectPath !== projectPath);
      for (const kept of back) live.set(terminalId(slot, kept.index), kept);
      return back.map(({ index, directory, session }) => ({ index, directory, session, dispatcherPath: null }));
    },
    // What the records have since (agentStore's follower).
    said(session: string, lines: SessionLine[]): void {
      const id = paneOf(session);
      if (id === undefined) return;
      ports.push(id, { kind: 'lines', session, lines });
      const own = store.session(session)?.agentSession;
      if (lines.some((line) => isMarking(line, own))) mark(id, session);
      // One on its way gives the rest once it is through. Given here as well, an agent that ends each time it
      // opens would be started for ever, by one text after the other.
      const kept = live.get(id);
      if (kept !== undefined && !telling.includes(kept) && lines.some((line) => line.kind === 'opened')) giveUndelivered(id);
    },
    interrupted(session: string): void {
      const id = paneOf(session);
      if (id === undefined) return;
      tellState(id, session);
      mark(id, session);
    },
  };
}
export type AgentPanes = ReturnType<typeof agentPanes>;
