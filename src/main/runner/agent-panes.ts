import type { AgentPanePush, AgentPaneRead, PaneMark, Refused } from '../../shared/app/bridge';
import type { SessionLine } from '../../shared/agents/session-line';
import { isRecord } from '../../shared/app/is-record';
import { terminalId, paneFromId } from '../../shared/panes/terminals';
import { screenKey } from '../../shared/workers/screen-key';
import { isRefused } from '../actions/action';
import type { AgentActions } from '../actions/agent/agent-actions';
import type { KeptValue } from '../records/state';
import type { AgentStore } from './agent-store';

// Panes that hold a session of the runner's (docs/agents/README.md#the-screen). As under a Claude screen, the
// pane keeps its shell, hidden, and the renderer draws the session over it. Which session is in which pane
// is kept in the records, so a restart opens it on the same one, and everything that was said comes from there.

type Kept = { projectPath: string; index: number; directory: string; session: string };

export type AgentPanePorts = {
  kept: KeptValue;
  store: Pick<AgentStore, 'session' | 'lines'>;
  actions: Pick<AgentActions, 'open' | 'send' | 'stop'>;
  // Settled once the records have what was said while the app was away.
  ready: Promise<void>;
  newId(): string;
  // The pages' panes changed: every screen draws them again.
  changed(): void;
  push(id: string, push: AgentPanePush): void;
  mark(id: string, state: PaneMark): void;
};

const isKept = (value: unknown): value is Kept => isRecord(value) && typeof value.projectPath === 'string' && typeof value.index === 'number'
  && typeof value.directory === 'string' && typeof value.session === 'string';

const NOT_STARTED = 'The agent has not started. Your first message starts it.';
const NOT_A_PANE: Refused = { refused: 'No agent is in this pane' };

// What the lines leave the pane marked with, null when they change nothing: a question waits on the person,
// and a turn that ended is there to read. A subagent's own state is not the session's.
function markOf(lines: SessionLine[], own: string | null): PaneMark | null {
  let mark: PaneMark | null = null;
  for (const line of lines) {
    if (line.kind !== 'event') continue;
    const { record } = line;
    if (record.kind === 'question') mark = 'asks' in record ? 'blocked' : 'running';
    if (record.kind !== 'state' || line.session !== own) continue;
    if (record.state === 'running') mark = 'running';
    if (record.state === 'idle') mark = 'done';
  }
  return mark;
}

export function agentPanes(ports: AgentPanePorts) {
  const { store, actions } = ports;
  const live = new Map<string, Kept>();
  const read = ports.kept.read();
  // From before this launch, until their project opens.
  let waiting = Array.isArray(read) ? read.filter(isKept) : [];
  // Sessions on their way up, and why one that no runner heard of did not come up.
  const opening = new Map<string, Promise<Refused | null>>();
  const refusals = new Map<string, string>();

  const save = (): void => ports.kept.write([...live.values(), ...waiting]);
  const paneOf = (session: string): string | undefined => [...live].find(([, kept]) => kept.session === session)?.[0];
  const isAtWork = (session: string): boolean => ['running', 'needs-you'].includes(store.session(session)?.state ?? '');

  // The agent is started with the pane, so the screen knows what it can do before anything is said to it.
  function open(id: string, { session, directory }: Kept): Promise<Refused | null> {
    refusals.delete(session);
    const started = actions.open.call({ folder: directory, session }).then((answer) => {
      opening.delete(session);
      if (!isRefused(answer)) return null;
      // Once a runner had it, the session says itself why it ended.
      if (store.session(session) === undefined) refusals.set(session, answer.refused);
      if (live.get(id)?.session === session) ports.push(id, { kind: 'reread' });
      return answer;
    });
    opening.set(session, started);
    return started;
  }

  function begin(id: string, projectPath: string, directory: string): Promise<Refused | null> {
    const kept = { projectPath, index: paneFromId(id).index, directory, session: ports.newId() };
    live.set(id, kept);
    save();
    return open(id, kept);
  }

  // It may not run, and then there is nothing to stop.
  const letGo = ({ session }: Kept): void => { void actions.stop.call({ session }); };

  // One its agent never opened has nothing to go on with, so a message to it is the first of a new one.
  const hasOpened = (session: string): boolean => store.session(session)?.agentSession != null;

  return {
    start(id: string, projectPath: string, directory: string): void {
      const before = live.get(id);
      if (before !== undefined) letGo(before);
      void begin(id, projectPath, directory);
      ports.changed();
    },
    has: (id: string): boolean => live.has(id),
    ids: (): string[] => [...live.keys()],
    folder: (id: string): string | undefined => live.get(id)?.directory,
    directoryOf: (key: number): string | undefined => [...live].find(([id]) => screenKey(id) === key)?.[1].directory,
    // Undefined for a pane with no agent of the runner's in it.
    working(id: string): boolean | undefined {
      const kept = live.get(id);
      return kept && (opening.has(kept.session) || isAtWork(kept.session));
    },
    async read(id: string): Promise<AgentPaneRead | Refused> {
      await ports.ready;
      const kept = live.get(id);
      if (kept === undefined) return NOT_A_PANE;
      const { session } = kept;
      const isOpening = opening.has(session);
      const refused = refusals.get(session) ?? (store.session(session) === undefined && !isOpening ? NOT_STARTED : null);
      return { session, lines: store.lines(session, 0), isOpening, isInterrupted: store.session(session)?.state === 'interrupted', refused };
    },
    async send(id: string, content: unknown): Promise<Refused | null> {
      const kept = live.get(id);
      if (kept === undefined) return NOT_A_PANE;
      await ports.ready;
      let { session } = kept;
      const up = opening.get(session);
      if (up !== undefined) await up;
      if (!hasOpened(session)) {
        const started = begin(id, kept.projectPath, kept.directory);
        ports.push(id, { kind: 'reread' });
        const refused = await started;
        if (refused !== null) return refused;
        ({ session } = live.get(id) ?? kept);
      }
      const answer = await actions.send.call({ session, content });
      refusals.delete(session);
      return isRefused(answer) ? answer : null;
    },
    // The conversation there is stays in the records.
    startAgain(id: string): Refused | null {
      const kept = live.get(id);
      if (kept === undefined) return NOT_A_PANE;
      if (isAtWork(kept.session)) return { refused: 'The agent is at work. Stop its turn before you start a new conversation.' };
      letGo(kept);
      void begin(id, kept.projectPath, kept.directory);
      ports.push(id, { kind: 'reread' });
      return null;
    },
    // Text another session or the app has for whoever is in the pane. False when that is no agent of the runner's.
    tell(id: string, text: string): boolean {
      if (!live.has(id)) return false;
      void this.send(id, [{ type: 'text', text }]).then((refused) => {
        const session = live.get(id)?.session;
        if (refused === null || session === undefined) return;
        // Nobody waits on the answer, so the screen says the text did not arrive.
        refusals.set(session, `A message for this agent did not arrive. ${refused.refused}`);
        ports.push(id, { kind: 'reread' });
      });
      return true;
    },
    // The pane closed: its agent goes with it.
    drop(id: string): void {
      const kept = live.get(id);
      if (kept === undefined) return;
      live.delete(id);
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
      const mark = markOf(lines, store.session(session)?.agentSession ?? null);
      if (mark !== null) ports.mark(id, mark);
    },
    interrupted(session: string): void {
      const id = paneOf(session);
      if (id !== undefined) ports.push(id, { kind: 'reread' });
    },
  };
}
export type AgentPanes = ReturnType<typeof agentPanes>;
