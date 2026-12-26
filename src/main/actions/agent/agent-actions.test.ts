import { existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { beforeAll, expect, it } from 'vitest';
import { MAIN_INDEX } from '../../../shared/panes/terminals';
import { until } from '../../../shared/testing/until';
import { readChoices } from '../../agents/profiles/profile';
import { pickedChoice, startChoice, type Choices, type StartPorts } from '../../agents/profiles/start-choice';
import { carry, withCarried } from '../../runner/carried-chat';
import { agentRequests } from '../../runner/agent-requests';
import { AGENT_REQUEST } from '../../runner/agent-cli';
import { runnerFolder, type AgentStart } from '../../runner/runner-protocol';
import type { AgentSetup } from '../../runner/agent-launch';
import { asksWhileOpening, buildRunner, exited, hasSaid, machine, recordsOf, saidIn, stateIs, type App, type Machine } from '../../runner/runner-fixture';
import { createSpool, headerOf, spoolFile } from '../../runner/spool';
import { runnerSuite } from '../../testing/windows-skips';
import type { SessionReply } from '../../workers/session-cli';
import { agentActions } from './agent-actions';

runnerSuite('the actions on an agent\'s session', { concurrent: true, timeout: 60_000 }, () => {
  let entry = '';
  beforeAll(async () => { entry = await buildRunner(); }, 60_000);

  // The actions as the socket hands them over, with the stand-in agent for every start.
  function door(place: Machine, app: App, changes: Partial<AgentStart> = {}, written: { profiles: unknown; rules: unknown } = { profiles: {}, rules: {} }) {
    let made = 0;
    const isWorktree = { is: false };
    const prepared: AgentSetup[] = [];
    const choices: Choices = { project: null, personHere: null, person: readChoices('settings.json', written) };
    const startPorts: StartPorts = { agents: [{ id: 'stand-in', name: 'Stand-in', asks: true, needsModel: false, offer: () => Promise.resolve({ models: ['small', 'large'], efforts: ['low', 'high'], usedUp: null }) }], noSandbox: null };
    const runnersFolder = runnerFolder(place.userData);
    const actions = agentActions({
      runners: app, store: app.store, newId: () => `session-${made += 1}`,
      place: (folder) => (folder !== place.project ? { refused: 'no project' }
        : { project: place.project, role: isWorktree.is ? { role: 'worker', worktree: folder } : { role: 'main', project: place.project } }),
      choose: (_place, purpose, dispatch) => startChoice({ purpose, dispatch }, choices, startPorts),
      chooseAs: (_place, purpose, pick, before) => pickedChoice(purpose, pick, before === undefined ? null : { level: before.level, sandbox: before.switches }, choices, startPorts),
      carry: (session, before) => carry(runnersFolder, session, { ...before, agent: 'Stand-in', lines: app.store.lines(before.id, 0) }),
      prepare: (session, setup) => {
        prepared.push(setup);
        const { level, model, effort, sandbox } = setup;
        const start = place.start('', { level, model, effort, ...changes });
        // The action names the session, and the number to go on from, itself. No test here has a sandbox.
        return Promise.resolve(withCarried({ ...start, sandbox: { ...start.sandbox, switches: { ...start.sandbox.switches, ...sandbox, sandbox: false } } }, runnersFolder, session));
      },
    });
    const answer = agentRequests(actions, { folder: (folder) => folder, session: (id) => app.store.session(id)?.project }, () => Promise.resolve({ ok: true, output: 'not mine' }));
    const ask = (verb: string, input: unknown, directory = place.project): Promise<SessionReply> => answer({ directory, args: [AGENT_REQUEST, verb, JSON.stringify(input)] });
    return { ask, isWorktree, answer, prepared, actions };
  }

  // `session-1`, stopped, as one the stand-in knows from an earlier run.
  async function stoppedSession(place: Machine, app: App): Promise<void> {
    const { ask } = door(place, app);
    await ask('start', { prompt: 'hello' });
    await stateIs(app, 'session-1', 'idle');
    await ask('stop', { session: 'session-1' });
    await until(() => !app.holds('session-1'));
    place.database.exec('UPDATE agent_sessions SET agent_session = \'kept-session\'');
  }

  it('starts a session in the folder it is asked from, and reads what it said', async () => {
    const place = machine(entry);
    const app = place.app();
    const { ask, answer } = door(place, app);
    expect(await ask('start', { prompt: 'hello', folder: '/elsewhere' })).toEqual({ ok: true, output: expect.stringMatching(/^session-1 0\nno rule names a profile/) as string });
    await hasSaid(app, 'session-1', 'Hello there');
    await stateIs(app, 'session-1', 'idle');
    const { output } = await ask('read', { session: 'session-1', after: 1 });
    expect(output.split('\n')).toHaveLength(app.store.lines('session-1', 1).length);
    expect((await ask('list', {})).output).toBe(`session-1  stand-in  idle  ${place.project}`);
    expect(await answer({ directory: '/', args: ['other'] })).toEqual({ ok: true, output: 'not mine' });
    await app.stopAll();
  });

  it('gives an agent\'s worker no more than the agent has, and only reading in the project\'s own checkout', async () => {
    const place = machine(entry);
    const app = place.app();
    const { actions, prepared, isWorktree } = door(place, app, {}, {
      profiles: { closed: { agent: 'stand-in', sandbox: { pushing: false, internet: ['example.com'] } }, open: { agent: 'stand-in', sandbox: { sandbox: false, docker: true, workerMerging: true, hookNotice: false } } },
      rules: { main: 'closed', worker: 'open' },
    });
    const folder = place.project;
    expect(await actions.open.call({ folder, session: 'asker' })).toHaveProperty('output');
    // As the records of a real start would have it: no start of this test has a sandbox.
    place.database.exec('UPDATE agent_sessions SET switches = json_set(switches, \'$.sandbox\', json(\'true\'))');
    expect(await actions.open.call({ folder, session: 'guest', isWorker: true, askedBy: 'asker' })).toHaveProperty('output');
    isWorktree.is = true;
    expect(await actions.open.call({ folder, session: 'worker', isWorker: true, askedBy: 'asker' })).toHaveProperty('output');
    expect(await actions.open.call({ folder, session: 'mains', isWorker: true })).toHaveProperty('output');
    expect(prepared).toMatchObject([
      { level: 'go-ahead', sandbox: { pushing: false } },
      { level: 'read-only' },
      { level: 'go-ahead', sandbox: { sandbox: true, pushing: false, internet: ['example.com'], docker: false, workerMerging: true, hookNotice: true } },
      { level: 'go-ahead', sandbox: { sandbox: false, docker: true } },
    ]);
    place.database.exec('UPDATE agent_sessions SET level = \'read-only\' WHERE id = \'asker\'');
    expect(await actions.open.call({ folder, session: 'read', isWorker: true, askedBy: 'asker' })).toEqual({ refused: 'An agent that only reads starts no worker' });
    expect(await actions.open.call({ folder, session: 'lost', isWorker: true, askedBy: 'nobody' })).toHaveProperty('refused');
    await app.stopAll();
  });

  it('opens a session for a screen, and tells it what it was sent and which model was picked', async () => {
    const environment = { ...process.env, STAND_IN_MODELS: 'small,large' } as Record<string, string>;
    const place = machine(entry, { environment });
    const app = place.app();
    const { actions, ask } = door(place, app, { sandbox: { ...place.start('').sandbox, environment } });
    const session = 'mine';
    expect(await actions.open.call({ folder: place.project, session })).toMatchObject({ output: expect.stringContaining('no rule') as string });
    expect(app.store.lines(session, 0).some((line) => line.kind === 'opened' && line.abilities?.resume)).toBe(true);
    expect(await actions.open.call({ folder: place.project, session })).toMatchObject({ refused: expect.stringContaining('already') as string });
    expect(await actions.open.call({ folder: '/elsewhere', session: 'other' })).toEqual({ refused: 'no project' });
    expect(await actions.open.call({ folder: place.project })).toHaveProperty('refused');
    expect(await actions.choose.call({ session, option: 'model', value: 'large' })).toHaveProperty('output');
    expect(await actions.choose.call({ session, option: 'mood', value: 'fine' })).toHaveProperty('refused');
    expect(await actions.send.call({ session, content: [{ type: 'text', text: 'model' }] })).toHaveProperty('output');
    expect(await actions.send.call({ session, content: [{ type: 'image' }] })).toHaveProperty('refused');
    await hasSaid(app, session, 'On large with low');
    expect(await actions.withdraw.call({ session, message: 'none' })).toMatchObject({ refused: expect.stringContaining('already read') as string });
    expect(await actions.withdraw.call({ session })).toHaveProperty('refused');
    // The command has no way to them: they check no project.
    expect(await ask('open', { folder: place.project, session: 'theirs' })).toMatchObject({ ok: false });
    await app.stopAll();
  });

  it('goes on from a chat on the agent and model picked, held as that chat was, which stays as it is', async () => {
    const environment = { ...process.env, STAND_IN_MODELS: 'small,large' } as Record<string, string>;
    const place = machine(entry, { environment });
    const app = place.app();
    const { actions, prepared } = door(place, app, { sandbox: { ...place.start('').sandbox, environment } }, { profiles: { closed: { agent: 'stand-in', level: 'ask', sandbox: { pushing: false } } }, rules: { main: 'closed' } });
    const folder = place.project;
    await actions.open.call({ folder, session: 'before' });
    await actions.send.call({ session: 'before', content: [{ type: 'text', text: 'hello' }] });
    await hasSaid(app, 'before', 'Hello there');
    await stateIs(app, 'before', 'idle');
    const lines = app.store.lines('before', 0);
    const pick = { agent: 'stand-in', model: 'large' };
    expect(await actions.open.call({ folder, session: 'after', from: 'before', pick })).toHaveProperty('output');
    expect(prepared.at(-1)).toMatchObject({ model: 'large', level: 'ask', sandbox: { pushing: false } });
    expect(app.store.lines('after', 0)).toContainEqual(expect.objectContaining({ record: expect.objectContaining({ kind: 'notice', title: expect.stringContaining('goes on from an earlier one') as string }) as object }));
    await actions.send.call({ session: 'after', content: [{ type: 'text', text: 'told' }] });
    await hasSaid(app, 'after', '- hello');
    expect(saidIn(app, 'after')).toContain('Hello there');
    expect(app.store.lines('before', 0)).toEqual(lines);
    expect(await actions.open.call({ folder, session: 'lost', from: 'nobody', pick })).toEqual({ refused: expect.stringContaining('no session any more') as string });
    expect(await actions.open.call({ folder, session: 'lost', pick: { agent: '' } })).toHaveProperty('refused');
    await app.stopAll();
  });

  it('refuses what it cannot read or start', async () => {
    const place = machine(entry);
    const app = place.app();
    const { ask } = door(place, app);
    for (const [verb, input] of [
      ['start', {}], ['start', { prompt: 'x', profile: 'nobody' }], ['start', { prompt: 'x', profile: '' }],
      ['send', { session: 'none', text: 'x' }], ['send', { session: 'none' }], ['send', {}],
      ['answer', { session: 'none', question: 'q', answer: { choice: 'x' } }], ['answer', { session: 'none', question: 'q', answer: 'x' }], ['answer', { session: 'none' }], ['answer', {}],
      ['stop', { session: 'none' }], ['cancel', {}], ['read', { session: 'none' }], ['read', { session: 'none', after: -1 }], ['read', {}], ['dance', {}], ['list', null],
    ] as const) expect(await ask(verb, input), `${verb} ${JSON.stringify(input)}`).toMatchObject({ ok: false });
    expect(await ask('start', { prompt: 'x' }, '/elsewhere')).toEqual({ ok: false, output: 'no project' });
    expect(place.processes).toEqual([]);
  });

  it('starts on the profile the rules give the folder, and resumes on it whatever they say since', async () => {
    const environment = { ...process.env, STAND_IN_MODELS: 'small,large' } as Record<string, string>;
    const place = machine(entry, { environment });
    const app = place.app();
    const changes = { sandbox: { ...place.start('').sandbox, environment } };
    const profiles = { careful: { agent: 'stand-in', model: 'large', effort: 'high', level: 'ask', sandbox: { pushing: false } }, quick: { agent: 'stand-in', model: 'small' } };
    const { ask } = door(place, app, changes, { profiles, rules: { main: 'careful' } });
    expect(await ask('start', { prompt: 'model' })).toEqual({ ok: true, output: 'session-1 0\nthe rule for main in settings.json names it' });
    await hasSaid(app, 'session-1', 'On large with high');
    const kept = { agent: 'stand-in', level: 'ask', model: 'large', effort: 'high', switches: { pushing: false } };
    expect(app.store.session('session-1')).toMatchObject(kept);
    await ask('start', { prompt: 'model', profile: 'quick' });
    await hasSaid(app, 'session-2', 'On small with low');

    await stateIs(app, 'session-1', 'idle');
    await ask('stop', { session: 'session-1' });
    await until(() => !app.holds('session-1'));
    place.database.exec("UPDATE agent_sessions SET agent_session = 'kept-session' WHERE id = 'session-1'");
    const since = door(place, app, changes, { profiles, rules: { main: 'quick' } });
    const before = saidIn(app, 'session-1').length;
    expect(await since.ask('send', { session: 'session-1', text: 'model' })).toMatchObject({ ok: true });
    await until(() => saidIn(app, 'session-1').slice(before).includes('On large with high'));
    expect(app.store.session('session-1')).toMatchObject(kept);
    expect(since.prepared).toMatchObject([{ agent: 'stand-in', level: 'ask', model: 'large', effort: 'high', sandbox: { pushing: false } }]);
    await app.stopAll();
  });

  it('reads and deletes no file that a made-up session leads to', async () => {
    const place = machine(entry);
    const app = place.app();
    await app.ready;
    const { ask } = door(place, app);
    const forged = path.join(runnerFolder(place.userData), 'forged.jsonl');
    const header = headerOf(place.start('forged', { level: 'go-ahead' }), place.project);
    writeFileSync(forged, `${JSON.stringify(header)}\n`);
    for (const [verb, input] of [['send', { text: 'x' }], ['answer', { question: 'q', answer: { choice: 'x' } }]] as const) {
      expect(await ask(verb, { session: '../forged', ...input }), verb).toEqual({ ok: false, output: 'There is no such session' });
    }
    expect(existsSync(forged)).toBe(true);
    expect(app.store.sessions()).toEqual([]);
  });

  it('says so when the first copy of a session failed, and copies it for nobody', async () => {
    const place = machine(entry);
    const app = place.app();
    await app.ready;
    const { ask } = door(place, app);
    const file = spoolFile(runnerFolder(place.userData), 'lost');
    createSpool(file, headerOf(place.start('lost'), place.project), 0).close();
    expect(await ask('send', { session: 'lost', text: 'x' })).toMatchObject({ ok: false, output: expect.stringContaining('not in the records yet') as string });
    expect(existsSync(file)).toBe(true);
    expect(app.store.sessions()).toEqual([]);
  });

  it('starts no work for the main of another project, by a new session or an old one', async () => {
    const place = machine(entry);
    const app = place.app();
    const { ask, answer } = door(place, app);
    await ask('start', { prompt: 'hello' });
    await stateIs(app, 'session-1', 'idle');
    const asked = (verb: string, input: unknown): Promise<SessionReply> =>
      answer({ directory: place.project, args: [AGENT_REQUEST, verb, JSON.stringify(input)], pane: `1:${MAIN_INDEX}`, paneProject: '/another' });
    for (const [verb, input] of [
      ['start', { prompt: 'hello' }], ['send', { session: 'session-1', text: 'hello' }], ['answer', { session: 'session-1', question: 'q', answer: { choice: 'x' } }],
    ] as const) expect(await asked(verb, input), verb).toMatchObject({ ok: false, output: expect.stringContaining('another project') as string });
    expect(await asked('read', { session: 'session-1' })).toMatchObject({ ok: true });
    await app.stopAll();
  });

  it('takes two messages that come together to a stopped session, in their order', async () => {
    const place = machine(entry);
    const app = place.app();
    await stoppedSession(place, app);
    const { ask } = door(place, app);
    const replies = await Promise.all(['wait', 'second'].map((text) => ask('send', { session: 'session-1', text })));
    expect(replies).toMatchObject([{ ok: true }, { ok: true }]);
    await hasSaid(app, 'session-1', 'Heard second');
    await app.stopAll();
  });

  it('starts nothing for a message that waited when the stop came, and starts for one after it', async () => {
    const place = machine(entry);
    const app = place.app();
    await stoppedSession(place, app);
    const { ask } = door(place, app, { program: asksWhileOpening });
    const waiting = ['first', 'second'].map((text) => ask('send', { session: 'session-1', text }));
    await until(() => app.store.openQuestions('session-1').length === 1);
    const [{ id: kept }] = app.store.openQuestions('session-1');
    expect(await ask('stop', { session: 'session-1' })).toMatchObject({ ok: true });
    const after = ask('send', { session: 'session-1', text: 'third' });
    expect(await Promise.all(waiting)).toEqual([
      { ok: false, output: expect.stringContaining('stopped as it started') as string }, { ok: false, output: 'The session was stopped after this was sent' },
    ]);
    // The question it was stopped at is kept, beside the one the next start asks.
    const next = () => app.store.openQuestions('session-1').find(({ id }) => id !== kept);
    await until(() => next() !== undefined);
    await ask('answer', { session: 'session-1', question: next()?.id, answer: { none: 'declined' } });
    expect(await after).toMatchObject({ ok: true });
    await hasSaid(app, 'session-1', 'You said third');
    expect(saidIn(app, 'session-1')).not.toContain('second');
    await app.stopAll();
  });

  it('stops a session before a runner has it, and starts nothing for what was sent', async () => {
    const place = machine(entry);
    const earlier = place.app();
    await stoppedSession(place, earlier);
    earlier.leave();
    await exited(place.processes[0]);

    const app = place.app();
    const { ask } = door(place, app, { program: asksWhileOpening });
    const sendTwo = () => ['first', 'second'].map((text) => ask('send', { session: 'session-1', text }));
    const stoppedSince = { ok: false, output: 'The session was stopped after this was sent' };
    // Before the start.
    const early = sendTwo();
    expect(await ask('stop', { session: 'session-1' })).toMatchObject({ ok: true });
    expect(await Promise.all(early)).toEqual([stoppedSince, stoppedSince]);
    expect(place.processes).toHaveLength(1);
    // While the runner comes up.
    const late = sendTwo();
    await until(() => place.processes.length === 2);
    expect(app.holds('session-1')).toBe(false);
    expect(await ask('stop', { session: 'session-1' })).toMatchObject({ ok: true });
    expect(await Promise.all(late)).toEqual([{ ok: false, output: expect.stringContaining('stopped as it started') as string }, stoppedSince]);
    await until(() => !app.holds('session-1'));
    expect(await ask('stop', { session: 'session-1' })).toEqual({ ok: false, output: 'This session is not running' });
    await app.stopAll();
  });

  it('takes the answer to what an agent asks as it opens, while the message that started it waits', async () => {
    const place = machine(entry);
    const app = place.app();
    await stoppedSession(place, app);
    const { ask } = door(place, app, { program: asksWhileOpening });
    const sent = ask('send', { session: 'session-1', text: 'go on' });
    await until(() => app.store.openQuestions('session-1').length === 1);
    expect(await ask('answer', { session: 'session-1', question: app.store.openQuestions('session-1')[0].id, answer: { values: { color: 'red' } } })).toMatchObject({ ok: true });
    expect(await sent).toMatchObject({ ok: true });
    await hasSaid(app, 'session-1', 'You said go on');
    await app.stopAll();
  });

  it('refuses a message while the last of the session cannot be copied, and takes it after', async () => {
    const place = machine(entry);
    const app = place.app();
    const { ask } = door(place, app);
    await ask('start', { prompt: 'hello' });
    await stateIs(app, 'session-1', 'idle');
    place.database.exec('UPDATE agent_sessions SET agent_session = \'kept-session\'');
    const { copy } = app.store;
    app.store.copy = () => { throw new Error('the disk is full'); };
    await ask('stop', { session: 'session-1' });
    await until(() => !app.holds('session-1'));
    expect(await ask('send', { session: 'session-1', text: 'hello' })).toMatchObject({ ok: false, output: expect.stringContaining('not in the records yet') as string });
    app.store.copy = copy;
    expect(await ask('send', { session: 'session-1', text: 'once more' })).toMatchObject({ ok: true });
    await hasSaid(app, 'session-1', 'You said once more');
    await app.stopAll();
  });

  it('resumes a session by a message, and by the answer it was stopped for', async () => {
    const place = machine(entry);
    const before = place.app();
    const first = door(place, before);
    await first.ask('start', { prompt: 'ask' });
    await until(() => before.store.openQuestions('session-1').length === 1);
    before.leave();
    await exited(place.processes[0]);
    // The stand-in knows only this one from an earlier run.
    place.database.exec('UPDATE agent_sessions SET agent_session = \'kept-session\'');

    const after = place.app();
    const { ask, isWorktree } = door(place, after);
    await after.ready;
    place.database.exec('UPDATE agent_sessions SET agent_session = \'kept-session\'');
    const [{ id }] = after.store.openQuestions('session-1');
    expect(await ask('answer', { session: 'session-1', question: 'another', answer: { choice: 'yes' } })).toMatchObject({ ok: false, output: expect.stringContaining('not waiting') as string });
    // No answer to this question, which stays open.
    for (const answer of [{ choice: 'allow' }, { values: {} }]) expect(await ask('answer', { session: 'session-1', question: id, answer })).toEqual({ ok: false, output: 'That is no answer to this question' });
    // Nor is one with a stop right behind it.
    const stoppedAnswer = ask('answer', { session: 'session-1', question: id, answer: { choice: 'yes' } });
    expect(await ask('stop', { session: 'session-1' })).toMatchObject({ ok: true });
    expect(await stoppedAnswer).toEqual({ ok: false, output: 'The session was stopped after this was sent' });
    expect(place.processes).toHaveLength(1);
    expect(after.store.openQuestions('session-1')).toMatchObject([{ id }]);
    const { copied } = await stateIs(after, 'session-1', 'needs-you');
    expect(await ask('answer', { session: 'session-1', question: id, answer: { choice: 'yes' } })).toEqual({ ok: true, output: `session-1 ${copied}` });
    await hasSaid(after, 'session-1', 'The answer is: Allow');
    await stateIs(after, 'session-1', 'idle');

    // Running: straight to the agent.
    await ask('send', { session: 'session-1', text: 'ask' });
    await until(() => after.store.openQuestions('session-1').length === 1);
    await ask('answer', { session: 'session-1', question: after.store.openQuestions('session-1')[0].id, answer: { choice: 'no' } });
    await hasSaid(after, 'session-1', 'You chose no');
    await ask('send', { session: 'session-1', text: 'wait' });
    await stateIs(after, 'session-1', 'running');
    await ask('cancel', { session: 'session-1' });
    await until(() => recordsOf(after, 'session-1').some((record) => record.kind === 'state' && record.stopped === 'cancelled'));

    // Right behind the stop, with the agent still there: it waits, and starts the session again.
    await ask('stop', { session: 'session-1' });
    expect(after.holds('session-1')).toBe(true);
    place.database.exec('UPDATE agent_sessions SET agent_session = \'kept-session\'');
    expect(await ask('send', { session: 'session-1', text: 'once more' })).toMatchObject({ ok: true });
    await hasSaid(after, 'session-1', 'You said once more');
    await ask('stop', { session: 'session-1' });
    await until(() => !after.holds('session-1'));
    isWorktree.is = true;
    expect(await ask('send', { session: 'session-1', text: 'hello' })).toMatchObject({ ok: false, output: expect.stringContaining('no longer what it was') as string });
    isWorktree.is = false;
    expect(await ask('send', { session: 'session-1', text: 'hello' })).toMatchObject({ ok: true });
    await hasSaid(after, 'session-1', 'Hello there');
    await after.stopAll();
    place.database.exec('UPDATE agent_sessions SET agent_session = NULL');
    expect(await ask('send', { session: 'session-1', text: 'hello' })).toMatchObject({ ok: false, output: expect.stringContaining('never opened') as string });
  });
});
