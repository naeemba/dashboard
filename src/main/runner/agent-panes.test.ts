import { describe, expect, it } from 'vitest';
import type { AgentRecord, Question, StateRecord } from '../../shared/agents/agent-record';
import type { SessionLine } from '../../shared/agents/session-line';
import type { AgentPanePush } from '../../shared/app/bridge';
import { agentPanes } from './agent-panes';
import type { StoredSession } from './agent-store';

type Answer = { refused: string } | { output: string };
const settled = () => new Promise((resolve) => { setImmediate(resolve); });

function wired({ kept = null, last, lastAt = 1, sessions = {}, open = async () => ({ output: '' }), send = async () => ({ output: '' }) }: {
  kept?: unknown; last?: Omit<StateRecord, 'kind'>; lastAt?: number; sessions?: Record<string, { state: StoredSession['state']; agentSession: string | null; reason?: string; copied?: number }>; open?: (input: { session: string }) => Promise<Answer>; send?: (input: { session: string; content: unknown }) => Promise<Answer>;
} = {}) {
  const known = new Map(Object.entries(sessions));
  const pushed: [string, AgentPanePush][] = [];
  const told: string[] = [];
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
    store: { session: (id) => known.get(id) as unknown as StoredSession | undefined, lines: () => lines, openQuestions: () => asked, lastState: (id, after = 0) => {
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
    ready: Promise.resolve(), newId: () => { made += 1; return `s${made}`; }, changed: () => undefined, agentUp: (id) => { for (const text of mail.splice(0)) void post(id, text); }, push: (id, push) => pushed.push([id, push]),
    notify: (id, state, waiting, { lastMessage, toolStarted } = {}) => { heard.push([id, state, ...(toolStarted ? [`in ${toolStarted.name}`] : []), ...(waiting ? [`waits on ${waiting.background}`] : []), ...(lastMessage === undefined ? [] : [lastMessage])].join(' ')); },
    typedBefore: (id, isTyped) => { if (isTyped) heard.push(`${id} typed`); },
    atRest: (id, waiting, lastMessage, isNew) => heard.push([`${id} at rest${isNew ? ' anew' : ''}`, ...(waiting.background > 0 ? [`waits on ${waiting.background}`] : []), ...(lastMessage === '' ? [] : [lastMessage])].join(', ')), turnOver: (id) => heard.push(`${id} over`), ended: (id, why) => heard.push(`${id} ended: ${why}`),
  });
  return { panes, told, heard, lines, pushed, known, asked, mail, post, kept: () => written };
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

  it('starts nothing for a message whose pane closed while the agent started', async () => {
    const { panes, told, kept } = wired({ open: async () => { await settled(); return { refused: 'Stopped' }; } });
    panes.start('2:3', '/work/api', '/work/api');
    const sent = panes.send('2:3', []);
    panes.drop('2:3');
    // The next pane there is no answer to it either.
    panes.start('2:3', '/work/web', '/work/web');
    expect(await sent).toHaveProperty('refused');
    expect(told).toEqual(['open s1', 'stop s1', 'open s2']);
    panes.drop('2:3');
    expect(kept()).toEqual([]);
  });

  it('lets go of the agents in a folder that is gone', async () => {
    const { panes, told } = wired();
    panes.start('2:3', '/work/api', '/work/api.worktrees/fix/packages/web');
    panes.start('2:4', '/work/api', '/work/api.worktrees/fix-more');
    await settled();
    told.splice(0);
    panes.closeIn('/work/api.worktrees/fix');
    expect([panes.has('2:3'), panes.has('2:4')]).toEqual([false, true]);
    expect(told).toEqual(['stop s1']);
  });

  it('starts one agent for the messages that waited for a start that failed', async () => {
    let isInstalled = false;
    const { panes, told } = wired({ open: async () => { await settled(); return isInstalled ? { output: '' } : { refused: 'Not installed' }; } });
    panes.start('2:3', '/work/api', '/work/api');
    expect(await Promise.all([panes.send('2:3', []), panes.send('2:3', [])])).toEqual([{ refused: 'Not installed' }, { refused: 'Not installed' }]);
    expect(told.splice(0)).toEqual(['open s1', 'open s2']);
    isInstalled = true;
    expect(await Promise.all([panes.send('2:3', []), panes.send('2:3', [])])).toEqual([null, null]);
    expect(told).toEqual(['open s3', 'send s3', 'send s3']);
  });

  it('gives a message that waited to the new conversation asked for meanwhile', async () => {
    const { panes, told } = wired({ open: async ({ session }) => { await settled(); return session === 's1' ? { refused: 'Stopped' } : { output: '' }; } });
    panes.start('2:3', '/work/api', '/work/api');
    const sent = panes.send('2:3', []);
    expect(panes.startAgain('2:3')).toBeNull();
    expect(await sent).toBeNull();
    expect(told).toEqual(['open s1', 'stop s1', 'open s2', 'send s2']);
  });

  it('comes back on the session it had when its project opens, and starts nothing', async () => {
    const pane = { projectPath: '/work/api', index: 3, directory: '/work/api', session: 'old' };
    const { panes, told, kept } = wired({ kept: [pane, { ...pane, projectPath: '/work/other' }, 'broken'], sessions: { old: { state: 'interrupted', agentSession: 'theirs' } } });
    expect(panes.comeBack(2, '/work/api')).toEqual([{ index: 3, directory: '/work/api', session: 'old', dispatcherPath: null, taskName: null }]);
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
    await settled();
    known.set('s2', { state: 'needs-you', agentSession: 'theirs' });
    expect(panes.startAgain('2:3')).toHaveProperty('refused');
    // Stopped at its question when the app went: nothing runs that could be stopped first.
    known.set('s2', { state: 'needs-you', agentSession: 'theirs', reason: 'question' });
    expect(panes.working('2:3')).toBe(false);
    expect(panes.startAgain('2:3')).toBeNull();
  });

  it('passes on what its own session says, and takes text for the agent only in its own pane', async () => {
    const { panes, pushed, known } = wired();
    panes.start('2:3', '/work/api', '/work/api');
    await settled();
    expect(pushed.splice(0)).toMatchObject([['2:3', { kind: 'state', session: 's1', isOpening: true, refused: null }], ['2:3', { kind: 'state', isOpening: false }]]);
    known.set('s1', { state: 'interrupted', agentSession: 'theirs' });
    panes.said('s1', []);
    panes.said('someone', []);
    panes.interrupted('s1');
    expect(pushed).toEqual([['2:3', { kind: 'lines', session: 's1', lines: [] }], ['2:3', { kind: 'state', session: 's1', isOpening: false, isInterrupted: true, refused: null }]]);
    expect(await panes.tell('2:3', 'Mail')).toBeNull();
    expect(panes.tell('2:4', 'Mail')).toBeUndefined();
  });

  it('says how its turns and its questions go, and not how a subagent\'s do', async () => {
    const { panes, heard, known, asked, lines } = wired();
    panes.start('2:3', '/work/api', '/work/api');
    await settled();
    const say = (session: string, record: AgentRecord) => {
      lines.push({ order: 1, time: '', kind: 'event', session, record });
      panes.said('s1', lines.slice(-1));
    };
    const question: Question = { kind: 'question', id: 'q', asks: 'permission', title: 'Run it?', choices: [] };
    const answered = { kind: 'question', id: 'q', answer: { choice: 'yes' }, by: 'person' } as const;
    known.set('s1', { state: 'running', agentSession: 'theirs' });
    say('theirs', { kind: 'state', state: 'running' });
    say('child', { kind: 'state', state: 'idle' });
    say('theirs', { kind: 'message', id: 'm', who: 'agent', append: [{ type: 'text', text: 'It works' }] });
    asked.push(question, { ...question, id: 'other' });
    say('theirs', question);
    asked.shift();
    // The other question still waits.
    say('theirs', answered);
    asked.shift();
    say('theirs', answered);
    known.set('s1', { state: 'idle', agentSession: 'theirs' });
    say('theirs', { kind: 'state', state: 'idle', stopped: 'end_turn' });
    expect(heard).toEqual(['2:3 running', '2:3 blocked', '2:3 blocked', '2:3 running', '2:3 done It works']);
  });

  // Without it the app takes a quiet command for an agent that hangs, and stops it.
  it('says which command runs, again after a message to it, and stops the turn when asked', async () => {
    const { panes, heard, told, known, lines } = wired();
    panes.start('2:3', '/work/api', '/work/api');
    await settled();
    const say = (record: AgentRecord) => {
      lines.push({ order: lines.length + 1, time: '', kind: 'event', session: 'theirs', record });
      panes.said('s1', lines.slice(-1));
    };
    known.set('s1', { state: 'running', agentSession: 'theirs' });
    say({ kind: 'tool-call', id: 'c', name: 'Bash' });
    await panes.tell('2:3', 'And this');
    say({ kind: 'tool-call', id: 'c', status: 'completed' });
    expect(heard).toEqual(['2:3 running', '2:3 running in Bash', '2:3 running', '2:3 running in Bash', '2:3 running']);
    expect([panes.cancel('2:3'), panes.cancel('2:4'), told.at(-1)]).toEqual([true, false, 'cancel s1']);
  });

  // A sign calls off the `continue` the app sends after it stopped a turn that hung.
  it('takes nothing for a sign of life from its stop of a turn to that turn\'s end, or to the next message', async () => {
    const { panes, heard, known } = wired();
    panes.start('2:3', '/work/api', '/work/api');
    await settled();
    const say = (...records: AgentRecord[]) => { panes.said('s1', records.map((record) => ({ order: 1, time: '', kind: 'event', session: 'theirs', record }))); };
    const runs = (id: string): AgentRecord => ({ kind: 'tool-call', id, name: 'Bash' });
    await panes.tell('2:3', 'Fix it');
    known.set('s1', { state: 'running', agentSession: 'theirs' });
    panes.cancel('2:3');
    say(runs('a'), { kind: 'state', state: 'running' });
    expect(heard.splice(0)).toEqual(['2:3 running']);
    say({ kind: 'state', state: 'idle', stopped: 'cancelled' }, { kind: 'state', state: 'running' });
    expect(heard.splice(0)).toEqual(['2:3 over', '2:3 running']);
    panes.cancel('2:3');
    await panes.tell('2:3', 'continue');
    say(runs('b'));
    expect(heard).toEqual(['2:3 running', '2:3 running', '2:3 running in Bash']);
  });

  it('gives a sign of life for a turn that ended by itself after its stop, before its report', async () => {
    const { panes, heard, known } = wired();
    panes.start('2:3', '/work/api', '/work/api');
    await panes.tell('2:3', 'Fix it');
    known.set('s1', { state: 'running', agentSession: 'theirs' });
    panes.cancel('2:3');
    heard.splice(0);
    panes.said('s1', [{ order: 1, time: '', kind: 'event', session: 'theirs', record: { kind: 'state', state: 'idle', stopped: 'end_turn' } }]);
    expect(heard).toEqual(['2:3 running', '2:3 done']);
  });

  it('reports the turn that ended when a message waited for its end', async () => {
    const { panes, heard, known, lines } = wired();
    panes.start('2:3', '/work/api', '/work/api');
    await settled();
    await panes.tell('2:3', 'Fix it');
    known.set('s1', { state: 'running', agentSession: 'theirs' });
    const says = (id: string, who: 'agent' | 'person', text: string): AgentRecord => ({ kind: 'message', id, who, append: [{ type: 'text', text }] });
    lines.push(...[says('a', 'agent', 'Fixed'), { kind: 'state', state: 'idle' } as const, says('b', 'person', 'And this'), { kind: 'state', state: 'running' } as const]
      .map((record, at): SessionLine => ({ order: at + 1, time: '', kind: 'event', session: 'theirs', record })));
    panes.said('s1', lines.slice(1));
    expect(heard).toEqual(['2:3 running', '2:3 done Fixed', '2:3 running']);
  });

  const work = { prompt: 'Fix it', dispatcherPath: '/work/api', taskName: 'the fix', asker: { session: 'main', place: 1 } };
  const state = (record: object) => [{ order: 1, time: '', kind: 'event', session: 'theirs', record: { kind: 'state', ...record } }] as SessionLine[];

  it('gives a worker its task, and tells once how its turn ended', async () => {
    const { panes, heard, told, known, kept } = wired();
    panes.start('2:3', '/work/api', '/work/api.worktrees/fix', work);
    await settled();
    expect(told).toEqual(['open s1', 'send s1']);
    expect(panes.askerOf('2:3')).toEqual({ session: 'main', place: 1 });
    known.set('s1', { state: 'idle', agentSession: 'theirs' });
    panes.said('s1', state({ state: 'idle', background: [{ type: 'command', id: 'c' }] }));
    panes.said('s1', [{ order: 2, time: '', kind: 'closed', reason: 'finished' }]);
    expect(heard).toEqual(['2:3 running', '2:3 done waits on 1', LOST]);
    expect(kept()).toMatchObject([{ session: 's1', isAtWork: false, worker: { dispatcherPath: '/work/api', taskName: 'the fix' } }]);
    await panes.tell('2:3', 'And this');
    panes.said('s1', state({ state: 'idle', stopped: 'cancelled' }));
    await panes.tell('2:3', 'And this');
    panes.said('s1', state({ state: 'idle', error: 'No credit' }));
    expect(heard.slice(3)).toEqual(['2:3 running', '2:3 over', '2:3 running', '2:3 ended: No credit']);
  });

  // Work from a main or another agent changes who hears of it, never what it may do.
  it('holds a worker to the agent that started it, whoever gives it work after', async () => {
    const opened: unknown[] = [];
    const { panes } = wired({ open: async (input) => { opened.push((input as { askedBy?: string }).askedBy); return { output: '' }; } });
    panes.start('2:3', '/work/api', '/work/api.worktrees/fix', work);
    await settled();
    panes.handTo('2:3', '/work/api', { session: 'other', place: 2 });
    expect(panes.askerOf('2:3')).toEqual({ session: 'other', place: 2 });
    panes.handTo('2:3', '/work/api');
    expect(panes.askerOf('2:3')).toBeUndefined();
    expect(panes.startAgain('2:3')).toBeNull();
    expect(opened).toEqual(['main', 'main']);
  });

  it('stays the person\'s when it is handed work', async () => {
    const opened: unknown[] = [];
    const { panes } = wired({ open: async (input) => { opened.push((input as { isWorker?: true }).isWorker); return { output: '' }; } });
    panes.start('2:3', '/work/api', '/work/api');
    await settled();
    panes.handTo('2:3', '/work/api', { session: 'main', place: 1 });
    expect(panes.startAgain('2:3')).toBeNull();
    expect(opened).toEqual([undefined, undefined]);
  });

  it('tells that a worker could not start', async () => {
    const { panes, heard } = wired({ open: async () => ({ refused: 'Not installed' }) });
    panes.start('2:3', '/work/api', '/work/api', work);
    await settled();
    expect(heard).toEqual(['2:3 running', '2:3 ended: Not installed']);
  });

  it('tells after a restart of the turn that ended meanwhile, and only of that one', async () => {
    const pane = { projectPath: '/work/api', index: 3, directory: '/work/api', session: 'one', isAtWork: true, worker: { dispatcherPath: '/work/api', taskName: null } };
    const { panes, heard } = wired({
      kept: [pane, { ...pane, index: 4, session: 'two' }, { ...pane, index: 5, session: 'three' }, { ...pane, index: 6, session: 'one', isAtWork: false }],
      sessions: { one: { state: 'idle', agentSession: 'theirs' }, two: { state: 'interrupted', agentSession: 'theirs' }, three: { state: 'running', agentSession: 'theirs' } },
    });
    expect(panes.comeBack(2, '/work/api')).toMatchObject([{ dispatcherPath: '/work/api' }, {}, {}, {}]);
    await settled();
    expect(heard).toEqual(['2:3 done', '2:4 ended: its agent no longer runs', '2:5 running', '2:6 at rest']);
  });

  // The ledger is empty after a restart, and reads a pane it knows nothing of as one at work.
  it.each([['closed', '2:3 at rest'], ['interrupted', '2:3 at rest'], ['idle', '2:3 at rest, waits on 1']] as const)('says after a restart that a pane whose session is %s is at rest, with what its agent left running', async (state, said) => {
    const { panes, heard } = wired({ kept: [{ projectPath: '/work/api', index: 3, directory: '/work/api', session: 'old' }], sessions: { old: { state, agentSession: 'theirs' } }, last: { state: 'idle', background: [{ type: 'terminal', id: 't' }] } });
    panes.comeBack(2, '/work/api');
    await settled();
    expect(heard).toEqual([said]);
  });

  it.each([['with its agent there', undefined], ['with its agent stopped at it', 'question']])('says after a restart that a question waits, %s', async (_, reason) => {
    const { panes, heard, asked } = wired({
      kept: [{ projectPath: '/work/api', index: 3, directory: '/work/api', session: 'old', isAtWork: true }], sessions: { old: { state: 'needs-you', agentSession: 'theirs', reason } },
    });
    asked.push({ kind: 'question', id: 'q' } as unknown as Question);
    panes.comeBack(2, '/work/api');
    await settled();
    expect(heard).toEqual(['2:3 blocked']);
  });

  const BACK = { projectPath: '/work/api', index: 3, directory: '/work/api', session: 'old' };
  const LEFT = [{ type: 'terminal', id: 't' }];
  const LOST = '2:3 ended: its agent no longer runs, nor the work it had left in the background';
  it.each<[string, { pane?: object; state: StoredSession['state']; last?: Omit<StateRecord, 'kind'>; reason?: string }, string[]]>([
    ['left work that still runs', { pane: { isAtWork: true }, state: 'idle', last: { state: 'idle', background: LEFT } }, ['2:3 done waits on 1 It works']],
    ['left work that went with its agent', { pane: { isAtWork: true }, state: 'closed', last: { state: 'idle', background: LEFT } }, ['2:3 done waits on 1 It works', LOST]],
    ['was paused, and its agent went', { pane: { isPaused: true }, state: 'closed', last: { state: 'idle', background: LEFT } }, ['2:3 at rest, waits on 1, It works', LOST]],
    ['failed', { pane: { isAtWork: true }, state: 'idle', last: { state: 'idle', error: 'No credit' } }, ['2:3 ended: No credit']],
    ['failed, told then, with work left', { state: 'idle', last: { state: 'idle', error: 'No credit', background: LEFT } }, ['2:3 at rest, It works']],
    ['was paused on work that ended since', { pane: { isPaused: true }, state: 'closed', last: { state: 'idle', background: [] } }, ['2:3 done waits on 0 It works']],
    ['was stopped by the person', { pane: { isAtWork: true }, state: 'idle', last: { state: 'idle', stopped: 'cancelled' } }, ['2:3 at rest, It works']],
    ['never ended', { pane: { isAtWork: true }, state: 'closed', reason: 'stopped', last: { state: 'running' } }, ['2:3 ended: stopped']],
    ['was the person\'s', { pane: { isTyped: true }, state: 'closed', last: { state: 'idle' } }, ['2:3 typed', '2:3 at rest, It works']],
  ])('says after a restart how the last turn went that %s, and once', async (_, { pane, state, last, reason }, said) => {
    const { panes, heard, lines, kept } = wired({ kept: [{ ...BACK, ...pane }], sessions: { old: { state, agentSession: 'theirs', reason } }, last });
    lines.push({ order: 1, time: '', kind: 'event', session: 'theirs', record: { kind: 'message', id: 'm', who: 'agent', append: [{ type: 'text', text: 'It works' }] } });
    panes.comeBack(2, '/work/api');
    await settled();
    expect(heard).toEqual(said);
    if (state === 'closed') expect(kept()).not.toContainEqual(expect.objectContaining({ isPaused: true }));
  });

  it.each([['ended', 'idle', '2:3 done'], ['still runs', 'running', '2:3 running']] as const)('tells of a turn that began before its project was open and %s', async (_, state, said) => {
    const { panes, heard, kept } = wired({ kept: [{ ...BACK, isAtWork: false }], sessions: { old: { state, agentSession: 'theirs' } } });
    const running = (session: string): SessionLine => ({ order: 1, time: '', kind: 'event', session, record: { kind: 'state', state: 'running' } });
    panes.said('old', [running('a subagent')]);
    expect(kept()).toMatchObject([{ isAtWork: false }]);
    panes.said('old', [running('theirs')]);
    expect(kept()).toMatchObject([{ isAtWork: true }]);
    panes.comeBack(2, '/work/api');
    await settled();
    expect(heard).toEqual([said]);
  });

  it('does not take a text given right after a restart for a turn that ended', async () => {
    const { panes, heard } = wired({ kept: [BACK], sessions: { old: { state: 'closed', agentSession: 'theirs' } }, last: { state: 'idle' } });
    panes.comeBack(2, '/work/api');
    await panes.tell('2:3', 'go');
    await settled();
    expect(heard).toEqual(['2:3 running']);
  });

  it('tells of a question that waits, also in a pane given a text right after the restart', async () => {
    const { panes, heard, asked } = wired({ kept: [{ ...BACK, isAtWork: true }], sessions: { old: { state: 'needs-you', agentSession: 'theirs' } } });
    asked.push({ kind: 'question', id: 'q' } as unknown as Question);
    panes.comeBack(2, '/work/api');
    await panes.tell('2:3', 'go');
    await settled();
    expect(heard.at(-1)).toBe('2:3 blocked');
  });

  it('keeps whose words it was given last, and that its turn left work', async () => {
    const { panes, kept } = wired();
    panes.start('2:3', '/work/api', '/work/api', work);
    await settled();
    expect(kept()).toMatchObject([{ isTyped: false }]);
    await panes.send('2:3', []);
    panes.said('s1', state({ state: 'idle', background: LEFT }));
    expect(kept()).toMatchObject([{ isTyped: true, isPaused: true }]);
    await panes.tell('2:3', 'And this');
    expect(kept()).toMatchObject([{ isTyped: false, isPaused: false }]);
  });

  it('tells of the work it left that went with its agent, once', async () => {
    const paused = async () => {
      const wire = wired();
      wire.panes.start('2:3', '/work/api', '/work/api', work);
      await settled();
      wire.panes.said('s1', state({ state: 'idle', background: LEFT }));
      wire.heard.splice(0);
      return wire;
    };
    const closed = (reason: 'agent-ended' | 'finished' | 'stopped'): SessionLine[] => [{ order: 2, time: '', kind: 'closed', reason }];
    for (const reason of ['agent-ended', 'finished', 'stopped'] as const) {
      const ended = await paused();
      ended.panes.said('s1', closed(reason));
      ended.panes.interrupted('s1');
      expect(ended.heard).toEqual([LOST]);
    }
    const lost = await paused();
    lost.panes.interrupted('s1');
    expect(lost.heard).toEqual([LOST]);
  });

  it('tells at once of a turn that was stopped in the middle, as by a quit', async () => {
    const { panes, heard, kept } = wired();
    panes.start('2:3', '/work/api', '/work/api', work);
    await settled();
    panes.said('s1', [{ order: 2, time: '', kind: 'closed', reason: 'stopped' }]);
    expect(heard).toEqual(['2:3 running', '2:3 ended: the agent ended (stopped)']);
    expect(kept()).toMatchObject([{ isAtWork: false }]);
  });

  it('ends the pause when the agent says that nothing it left still runs', async () => {
    const { panes, heard, kept } = wired();
    panes.start('2:3', '/work/api', '/work/api', work);
    await settled();
    panes.said('s1', state({ state: 'idle', background: LEFT }));
    // It did not say.
    panes.said('s1', state({ state: 'idle' }));
    expect(kept()).toMatchObject([{ isPaused: true }]);
    panes.said('s1', state({ state: 'idle', background: [] }));
    expect(heard).toEqual(['2:3 running', '2:3 done waits on 1', '2:3 done waits on 0']);
    expect(kept()).toMatchObject([{ isPaused: false }]);
  });

  it('says how much of the work it left still runs', async () => {
    const { panes, heard } = wired();
    panes.start('2:3', '/work/api', '/work/api', work);
    await settled();
    panes.said('s1', state({ state: 'idle', background: [...LEFT, ...LEFT] }));
    panes.said('s1', state({ state: 'idle', background: LEFT }));
    expect(heard).toEqual(['2:3 running', '2:3 done waits on 2', '2:3 done waits on 1']);
  });

  it('settles what the pane was with a new conversation, but not while a text is on its way', async () => {
    const { panes, heard, kept } = wired({ kept: [{ ...BACK, isPaused: true }], sessions: { old: { state: 'closed', agentSession: 'theirs' } }, last: { state: 'idle', background: LEFT } });
    panes.comeBack(2, '/work/api');
    panes.startAgain('2:3');
    await settled();
    expect(heard.splice(0)).toEqual(['2:3 at rest anew']);
    expect(kept()).toMatchObject([{ isAtWork: false, isPaused: false }]);
    const sent = panes.tell('2:3', 'go');
    panes.startAgain('2:3');
    expect(heard).toEqual(['2:3 running']);
    expect(kept()).toMatchObject([{ isAtWork: true }]);
    await sent;
  });

  const UNHEARD = '2:3 ended: the app closed before its agent had the last message';
  it.each<[string, { state: StoredSession['state']; reason?: string; copied: number; last?: Omit<StateRecord, 'kind'> }, string]>([
    ['finished', { state: 'closed', reason: 'finished', copied: 5, last: { state: 'idle' } }, UNHEARD],
    ['failed', { state: 'interrupted', reason: 'the runner ended', copied: 5, last: { state: 'idle', error: 'No credit' } }, UNHEARD],
    ['finished, its agent still there', { state: 'idle', copied: 5, last: { state: 'idle' } }, UNHEARD],
    ['finished, and its agent did not start again', { state: 'closed', reason: 'Not signed in', copied: 7 }, '2:3 ended: Not signed in'],
  ])('does not take the turn before for the one of a text the agent never had: it %s', async (_, { last, ...session }, said) => {
    const { panes, heard } = wired({ kept: [{ ...BACK, isAtWork: true, givenAt: 5 }], sessions: { old: { agentSession: 'theirs', ...session } }, last, lastAt: 4 });
    panes.comeBack(2, '/work/api');
    await settled();
    expect(heard).toEqual([said]);
  });

  it('keeps how far the records were when it was given a text', async () => {
    const { panes, known, kept } = wired({ kept: [BACK], sessions: { old: { state: 'closed', agentSession: 'theirs', copied: 5 } } });
    panes.comeBack(2, '/work/api');
    const given = panes.tell('2:3', 'go');
    expect(kept()).toMatchObject([{ givenAt: 5 }]);
    // What was said while the app was closed.
    known.set('old', { state: 'closed', agentSession: 'theirs', copied: 8 });
    await given;
    expect(kept()).toMatchObject([{ givenAt: 8 }]);
    panes.startAgain('2:3');
    expect(kept()).toMatchObject([{ givenAt: 0 }]);
  });

  // Its line answers only while a pane holds it (app-agents.ts).
  it('keeps a session for as long as a pane has it, its project open or not', () => {
    const { panes } = wired({ kept: [{ projectPath: '/work/api', index: 3, directory: '/work/api', session: 'old' }] });
    expect([panes.keeps('old'), panes.keeps('other')]).toEqual([true, false]);
    panes.comeBack(2, '/work/api');
    expect([panes.keeps('old'), panes.paneOf('old'), panes.sessionIn('2:3')]).toEqual([true, '2:3', 'old']);
    panes.drop('2:3');
    expect(panes.keeps('old')).toBe(false);
  });

  it('puts its agent on the model named, and says so when none has started', async () => {
    const { panes, told, known } = wired();
    panes.start('2:3', '/work/api', '/work/api');
    expect(await panes.chooseModel('2:3', 'large')).toEqual({ output: '' });
    expect(told).toEqual(['open s1', 'choose s1 model large']);
    // Asked while it starts, it is for the conversation that is there by then.
    panes.start('2:3', '/work/api', '/work/api');
    told.splice(0);
    const chosen = panes.chooseModel('2:3', 'small');
    panes.startAgain('2:3');
    expect(await chosen).toEqual({ output: '' });
    expect(told).toEqual(['stop s2', 'open s3', 'choose s3 model small']);
    known.clear();
    expect(await panes.chooseModel('2:3', 'large')).toHaveProperty('refused');
    expect(await panes.chooseModel('2:4', 'large')).toBeUndefined();
  });

  it('says on the screen that a text for the agent waits', async () => {
    const { panes } = wired({ open: async () => ({ refused: 'Not installed' }) });
    panes.start('2:3', '/work/api', '/work/api');
    expect(await panes.tell('2:3', 'Mail')).toEqual({ refused: 'Not installed' });
    expect(await panes.read('2:3')).toMatchObject({ refused: 'A message for this agent has not arrived yet: Not installed' });
  });

  it('gives it to the agent once one is up, and says until then that it waits', async () => {
    let isInstalled = false;
    const { panes, told, mail } = wired({ open: async () => (isInstalled ? { output: '' } : { refused: 'Not installed' }) });
    panes.start('2:3', '/work/api', '/work/api');
    await panes.tell('2:3', 'Mail');
    mail.push('Mail');
    // Another try that fails takes nothing down.
    expect(await panes.send('2:3', [])).toHaveProperty('refused');
    expect(await panes.read('2:3')).toMatchObject({ refused: expect.stringContaining('has not arrived yet') });
    told.splice(0);
    isInstalled = true;
    expect(await panes.send('2:3', [])).toBeNull();
    await settled();
    expect(told).toEqual(['open s4', 'send s4', 'send s4']);
    expect(await panes.read('2:3')).toMatchObject({ refused: null });
  });

  it('gives it to an agent that comes up with nobody writing to it', async () => {
    let isInstalled = false;
    const { panes, told, mail } = wired({ open: async () => (isInstalled ? { output: '' } : { refused: 'Not installed' }) });
    panes.start('2:3', '/work/api', '/work/api');
    await panes.tell('2:3', 'Mail');
    mail.push('Mail');
    isInstalled = true;
    panes.startAgain('2:3');
    panes.said('s3', [{ order: 1, time: '', kind: 'opened', session: 'theirs', protection: { isProtected: true, notes: [] } }]);
    await settled();
    expect(told.slice(-2)).toEqual(['open s3', 'send s3']);
    expect(await panes.read('2:3')).toMatchObject({ refused: null });
  });

  it('gives it to an agent that was there before and takes the next message', async () => {
    const pane = { projectPath: '/work/api', index: 3, directory: '/work/api', session: 'old' };
    let isInstalled = false;
    const { panes, told, mail } = wired({ kept: [pane], sessions: { old: { state: 'closed' as const, agentSession: 'theirs' } }, send: async () => (isInstalled ? { output: '' } : { refused: 'Not installed' }) });
    panes.comeBack(2, '/work/api');
    await panes.tell('2:3', 'Mail');
    mail.push('Mail');
    isInstalled = true;
    await panes.send('2:3', []);
    await settled();
    expect(told).toEqual(['send old', 'send old', 'send old']);
    expect(await panes.read('2:3')).toMatchObject({ refused: null });
  });

  const OLD = { kept: [{ projectPath: '/work/api', index: 3, directory: '/work/api', session: 'old' }], sessions: { old: { state: 'closed', agentSession: 'theirs' } } } as const;
  const UP: SessionLine[] = [{ order: 1, time: '', kind: 'opened', session: 'theirs', protection: { isProtected: true, notes: [] } }];

  // Two texts for an agent that is not running. Each starts it in its turn, as agent.send does.
  async function twoTexts(start: (count: number) => 'fails' | 'ends as it opened' | 'works') {
    const got: unknown[] = [];
    let starts = 0;
    let isUp = false;
    let turn: Promise<unknown> = Promise.resolve();
    const wire = wired({ ...OLD, send: ({ content }) => {
      const answer = turn.then(async (): Promise<Answer> => {
        if (!isUp) {
          starts += 1;
          await settled();
          const what = starts > 20 ? 'fails' : start(starts);
          if (what !== 'fails') wire.panes.said('old', UP);
          await settled();
          if (what !== 'works') return { refused: 'Ended' };
          isUp = true;
        }
        got.push(...(content as { text: string }[]).map(({ text }) => text));
        return { output: '' };
      });
      turn = answer;
      return answer;
    } });
    wire.panes.comeBack(2, '/work/api');
    void wire.post('2:3', 'ONE');
    void wire.post('2:3', 'TWO');
    for (let round = 0; round < 50; round++) await settled();
    return { got, starts, waiting: wire.mail };
  }

  it('gives each of two texts once when the start for the first fails', async () => {
    expect(await twoTexts((count) => (count === 1 ? 'fails' : 'works'))).toEqual({ got: ['TWO', 'ONE'], starts: 2, waiting: [] });
  });

  it('starts an agent that ends as it opens once for each of two texts, and not for ever', async () => {
    expect(await twoTexts(() => 'ends as it opened')).toEqual({ got: [], starts: 2, waiting: ['ONE', 'TWO'] });
  });

  it('gives a text refused by the conversation before to the one that is open by then, and not a message of the person\'s', async () => {
    const { panes, told, post, mail } = wired({ ...OLD, send: async ({ session }) => {
      if (session !== 'old') return { output: '' };
      await settled();
      await settled();
      return { refused: 'Stopped' };
    } });
    panes.comeBack(2, '/work/api');
    const [given, typed] = [post('2:3', 'Mail'), panes.send('2:3', [])];
    await settled();
    panes.startAgain('2:3');
    panes.said('s1', UP);
    await given;
    expect(await typed).toEqual({ refused: 'Stopped' });
    expect(told).toEqual(['send old', 'send old', 'stop old', 'open s1', 'send s1']);
    expect(mail).toEqual([]);
    expect(await panes.read('2:3')).toMatchObject({ refused: null });
  });

  it('takes no text for given that the conversation before took as it was replaced', async () => {
    const { panes, told, heard, post, mail } = wired({ ...OLD, send: async () => { await settled(); return { output: '' }; } });
    panes.comeBack(2, '/work/api');
    await settled();
    const given = post('2:3', 'Mail');
    await settled();
    panes.startAgain('2:3');
    await given;
    expect([told, mail]).toEqual([['send old', 'stop old', 'open s1', 'send s1'], []]);
    const typed = panes.send('2:3', []);
    await settled();
    panes.startAgain('2:3');
    expect(await typed).toHaveProperty('refused');
    expect(heard.at(-1)).toContain('2:3 ended: A new conversation began');
  });

  it('gives the reason of the last start while a text waits', async () => {
    let reason = 'Not installed';
    let isInRecords = false;
    const { panes, post, known } = wired({ open: async ({ session }) => {
      if (isInRecords) known.set(session, { state: 'closed', agentSession: null });
      return { refused: reason };
    } });
    panes.start('2:3', '/work/api', '/work/api');
    await post('2:3', 'Mail');
    reason = 'Not signed in';
    panes.startAgain('2:3');
    await settled();
    expect(await panes.read('2:3')).toMatchObject({ refused: 'A message for this agent has not arrived yet: Not signed in' });
    // One that failed in the runner, which the records know.
    isInRecords = true;
    reason = 'Not open in time';
    panes.startAgain('2:3');
    await settled();
    expect(await panes.read('2:3')).toMatchObject({ refused: 'A message for this agent has not arrived yet: Not open in time' });
  });
});
