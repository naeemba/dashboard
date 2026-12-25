import { describe, expect, it } from 'vitest';
import type { AgentRecord } from '../../shared/agents/agent-record';
import type { AgentPanePush } from '../../shared/app/bridge';
import { agentPanes } from './agent-panes';
import type { StoredSession } from './agent-store';

type Answer = { refused: string } | { output: string };
const settled = () => new Promise((resolve) => { setImmediate(resolve); });

function wired({ kept = null, sessions = {}, open = async () => ({ output: '' }) }: {
  kept?: unknown; sessions?: Record<string, { state: StoredSession['state']; agentSession: string | null }>; open?: (input: { session: string }) => Promise<Answer>;
} = {}) {
  const known = new Map(Object.entries(sessions));
  const pushed: [string, AgentPanePush][] = [];
  const told: string[] = [];
  const marks: string[] = [];
  let written = kept;
  let made = 0;
  const panes = agentPanes({
    kept: { read: () => written, write: (value) => { written = value; } },
    store: { session: (id) => known.get(id) as unknown as StoredSession | undefined, lines: () => [] },
    actions: {
      open: { call: async (input: { session: string }) => {
        told.push(`open ${input.session}`);
        const answer = await open(input);
        if ('output' in answer) known.set(input.session, { state: 'idle', agentSession: 'theirs' });
        return answer;
      } },
      send: { call: async (input: { session: string }) => { told.push(`send ${input.session}`); return { output: '' }; } },
      stop: { call: async (input: { session: string }) => { told.push(`stop ${input.session}`); return { output: '' }; } },
    } as unknown as Parameters<typeof agentPanes>[0]['actions'],
    ready: Promise.resolve(), newId: () => { made += 1; return `s${made}`; }, changed: () => undefined, push: (id, push) => pushed.push([id, push]), mark: (id, state) => marks.push(`${id} ${state}`),
  });
  return { panes, told, marks, pushed, known, kept: () => written };
}

describe('the panes that hold an agent of the runner\'s', () => {
  it('starts the agent with the pane, and holds a message until it is up', async () => {
    const { panes, told } = wired();
    panes.start('2:3', '/work/api', '/work/api');
    expect(panes.working('2:3')).toBe(true);
    await panes.send('2:3', [{ type: 'text', text: 'Hi' }]);
    expect(told).toEqual(['open s1', 'send s1']);
    expect(panes.working('2:3')).toBe(false);
    expect(panes.working('2:4')).toBeUndefined();
  });

  it('says why an agent did not start, and starts another for the next message', async () => {
    let isInstalled = false;
    const { panes, told } = wired({ open: async () => (isInstalled ? { output: '' } : { refused: 'Not installed' }) });
    panes.start('2:3', '/work/api', '/work/api');
    await settled();
    expect(await panes.read('2:3')).toMatchObject({ session: 's1', isOpening: false, refused: 'Not installed' });
    expect(await panes.send('2:3', [])).toEqual({ refused: 'Not installed' });
    isInstalled = true;
    expect(await panes.send('2:3', [])).toBeNull();
    expect(told).toEqual(['open s1', 'open s2', 'open s3', 'send s3']);
    expect(await panes.read('2:3')).toMatchObject({ session: 's3', refused: null });
  });

  it('comes back on the session it had when its project opens, and starts nothing', async () => {
    const pane = { projectPath: '/work/api', index: 3, directory: '/work/api', session: 'old' };
    const { panes, told, kept } = wired({ kept: [pane, { ...pane, projectPath: '/work/other' }, 'broken'], sessions: { old: { state: 'interrupted', agentSession: 'theirs' } } });
    expect(panes.comeBack(2, '/work/api')).toEqual([{ index: 3, directory: '/work/api', session: 'old', dispatcherPath: null }]);
    expect(panes.ids()).toEqual(['2:3']);
    expect(await panes.read('2:3')).toMatchObject({ session: 'old', isInterrupted: true, refused: null });
    await panes.send('2:3', []);
    expect(told).toEqual(['send old']);
    // The other project's pane is still kept when this one closes.
    panes.drop('2:3');
    expect(kept()).toEqual([{ ...pane, projectPath: '/work/other' }]);
    expect(told).toEqual(['send old', 'stop old']);
  });

  it('starts a new conversation, but not over an agent at work', async () => {
    const { panes, known, told } = wired();
    panes.start('2:3', '/work/api', '/work/api');
    await settled();
    known.set('s1', { state: 'running', agentSession: 'theirs' });
    expect(panes.startAgain('2:3')).toHaveProperty('refused');
    known.set('s1', { state: 'idle', agentSession: 'theirs' });
    expect(panes.startAgain('2:3')).toBeNull();
    expect(told).toEqual(['open s1', 'stop s1', 'open s2']);
    expect(panes.startAgain('2:9')).toHaveProperty('refused');
  });

  it('passes on what its own session says, and takes text for the agent only in its own pane', async () => {
    const { panes, pushed } = wired();
    panes.start('2:3', '/work/api', '/work/api');
    await settled();
    panes.said('s1', []);
    panes.said('someone', []);
    panes.interrupted('s1');
    expect(pushed).toEqual([['2:3', { kind: 'lines', session: 's1', lines: [] }], ['2:3', { kind: 'reread' }]]);
    expect(panes.tell('2:3', 'Mail')).toBe(true);
    expect(panes.tell('2:4', 'Mail')).toBe(false);
  });

  it('marks its pane as its turns and its questions go, and not as a subagent\'s do', async () => {
    const { panes, marks } = wired();
    panes.start('2:3', '/work/api', '/work/api');
    await settled();
    const say = (session: string, record: AgentRecord) => panes.said('s1', [{ order: 1, time: '', kind: 'event', session, record }]);
    say('theirs', { kind: 'state', state: 'running' });
    say('child', { kind: 'state', state: 'idle' });
    say('theirs', { kind: 'question', id: 'q', asks: 'permission', title: 'Run it?', choices: [] });
    say('theirs', { kind: 'question', id: 'q', answer: { choice: 'yes' }, by: 'person' });
    say('theirs', { kind: 'state', state: 'idle', stopped: 'end_turn' });
    expect(marks).toEqual(['2:3 running', '2:3 blocked', '2:3 running', '2:3 done']);
  });

  it('says on the screen that a text for the agent did not arrive', async () => {
    const { panes } = wired({ open: async () => ({ refused: 'Not installed' }) });
    panes.start('2:3', '/work/api', '/work/api');
    panes.tell('2:3', 'Mail');
    await settled();
    await settled();
    expect(await panes.read('2:3')).toMatchObject({ refused: 'A message for this agent did not arrive. Not installed' });
  });
});
