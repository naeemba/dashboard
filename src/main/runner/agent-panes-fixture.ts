import type { AgentPick } from '../../shared/agents/agent-pick';
import type { Question, StateRecord } from '../../shared/agents/agent-record';
import type { SessionLine } from '../../shared/agents/session-line';
import type { AgentPanePush, Refused } from '../../shared/app/bridge';
import { agentPanes } from './agent-panes';
import type { StoredSession } from './agent-store';

export type Answer = { refused: string } | { output: string };
export const settled = () => new Promise((resolve) => { setImmediate(resolve); });

// The panes over a store, an agent and a mailbox that are all in memory.
export function wired({ kept = null, last, lastAt = 1, sessions = {}, open = async () => ({ output: '' }), send = async () => ({ output: '' }) }: {
  kept?: unknown; last?: Omit<StateRecord, 'kind'>; lastAt?: number; sessions?: Record<string, { state: StoredSession['state']; agentSession: string | null; reason?: string; copied?: number }>; open?: (input: { session: string }) => Promise<Answer>; send?: (input: { session: string; content: unknown }) => Promise<Answer>;
} = {}) {
  const known = new Map(Object.entries(sessions));
  const pushed: [string, AgentPanePush][] = [];
  const told: string[] = [];
  // Whom the rules name for a main.
  const rules: { main: AgentPick | Refused | null } = { main: { agent: 'other', model: 'a' } };
  const heard: string[] = [];
  const lines: SessionLine[] = [];
  let written = kept;
  let made = 0;
  const asked: Question[] = [];
  // What the mailbox has for the pane: given again when the pane says an agent is up.
  const mail: string[] = [];
  // As the mailbox does it: only what was refused waits.
  const post = (id: string, text: string) => panes.tell(id, text)?.then((refused) => { if (refused !== null) mail.push(text); });
  const panes = agentPanes({
    kept: { read: () => written, write: (value) => { written = value; } },
    store: { session: (id) => known.get(id) as unknown as StoredSession | undefined, lines: () => lines, isBegun: () => lines.some((line) => line.kind === 'event' && line.record.kind === 'message'), openQuestions: () => asked, lastState: (id, after = 0) => {
      const said = last ?? (known.get(id)?.state === 'idle' ? { state: 'idle' as const } : undefined);
      return said && lastAt > after ? { kind: 'state', ...said } : undefined;
    } },
    actions: {
      open: { call: async (input: { session: string }) => {
        told.push(`open ${input.session}`);
        const answer = await open(input);
        if ('output' in answer) known.set(input.session, { state: 'idle', agentSession: 'theirs' });
        return answer;
      } },
      send: { call: async (input: { session: string; content: unknown }) => { told.push(`send ${input.session}`); return send(input); } },
      choose: { call: async (input: { session: string; option: string; value: string }) => { told.push(`choose ${input.session} ${input.option} ${input.value}`); return { output: '' }; } },
      cancel: { call: async (input: { session: string }) => { told.push(`cancel ${input.session}`); return { output: '' }; } },
      stop: { call: async (input: { session: string }) => { told.push(`stop ${input.session}`); return { output: '' }; } },
    } as unknown as Parameters<typeof agentPanes>[0]['actions'],
    ready: Promise.resolve(), mainAgent: () => rules.main, newId: () => { made += 1; return `s${made}`; }, changed: () => undefined, agentUp: (id) => { for (const text of mail.splice(0)) void post(id, text); }, push: (id, push) => pushed.push([id, push]),
    notify: (id, state, waiting, { lastMessage, toolStarted } = {}) => { heard.push([id, state, ...(toolStarted ? [`in ${toolStarted.name}`] : []), ...(waiting ? [`waits on ${waiting.background}`] : []), ...(lastMessage === undefined ? [] : [lastMessage])].join(' ')); },
    typedBefore: (id, isTyped) => { if (isTyped) heard.push(`${id} typed`); },
    atRest: (id, waiting, lastMessage, isNew) => heard.push([`${id} at rest${isNew ? ' anew' : ''}`, ...(waiting.background > 0 ? [`waits on ${waiting.background}`] : []), ...(lastMessage === '' ? [] : [lastMessage])].join(', ')), turnOver: (id) => heard.push(`${id} over`), ended: (id, why) => heard.push(`${id} ended: ${why}`),
  });
  return { panes, rules, told, heard, lines, pushed, known, asked, mail, post, kept: () => written };
}
