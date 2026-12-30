import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { appendFileSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { beforeAll, expect, it } from 'vitest';
import { neverWithin, nextTurn, until } from '../../shared/testing/until';
import { temporaryFolder } from '../testing/temporary-folder';
import { runnerSuite } from '../testing/windows-skips';
import { askOf, asksWhileOpening, buildRunner, exited, hasBegun, hasSaid, isWhole, machine, recordsOf, saidIn, silentAfterGreeting, spoolsIn, stateIs, text } from './runner-fixture';
import { NODE_TOO_OLD_EXIT } from './runner-node';
import { runnerFolder, type AnsweredQuestion } from './runner-protocol';
import { runnerServer } from './runner-server';
import { createSpool, headerOf, spoolFile } from './spool';
import type { StartedAgent } from './start-agent';

// Real processes throughout: an app's half, a runner from its bundle and the stand-in agent.
runnerSuite('the runner', { concurrent: true, timeout: 60_000 }, () => {
  let entry = '';
  beforeAll(async () => { entry = await buildRunner(); }, 60_000);

  // The questions the records say wait for the person.
  const questionIn = async (app: ReturnType<ReturnType<typeof machine>['app']>, session: string) => {
    await until(() => app.store.openQuestions(session).length === 1);
    return app.store.openQuestions(session)[0];
  };

  it.each([1, 2] as const)('runs a turn of an agent of version %i and keeps what it said in the records', async (protocol) => {
    const { app: open, start } = machine(entry);
    const app = open();
    await app.start(start('one', {}, protocol));
    await app.send('one', text('hello'));
    await hasSaid(app, 'one', 'Hello there');
    expect(await stateIs(app, 'one', 'idle')).toMatchObject({ agent: 'stand-in', role: 'main', level: 'ask', protection: { isProtected: false } });
    expect(isWhole(app.store.lines('one', 0))).toBe(true);
    await app.stopAll();
    expect(app.warnings).toEqual([]);
  });

  it('asks an agent what it has, and keeps no session of it and no runner', async () => {
    const { userData, app: open, start, processes } = machine(entry);
    const app = open();
    expect(await app.ask(askOf(start('one'), { model: 'large' }))).toEqual({ models: ['small', 'large'], efforts: ['low', 'high'], usedUp: null });
    // It ends at once and leaves a program of its own at the pipes.
    const leaving = "require('child_process').spawn(process.execPath, ['-e', 'setTimeout(() => {}, 60000)'], { stdio: 'inherit' }).on('spawn', () => process.exit(3))";
    expect(await app.ask(askOf(start('one'), { program: { program: process.execPath, programArguments: ['-e', leaving] } }))).toEqual({ refused: expect.stringContaining('Stand-in cannot start') as string });
    await expect(app.ask(askOf(start('one'), { program: { program: '/no/such/agent', programArguments: [] } }))).rejects.toThrow('ENOENT');
    expect([app.store.sessions(), spoolsIn(userData)]).toEqual([[], []]);
    // One that says nothing does not keep the runner once nobody waits for it.
    const silent = app.ask(askOf(start('one'), { program: silentAfterGreeting })).catch(() => 'gone');
    await nextTurn();
    app.leave();
    expect(await silent).toBe('gone');
    await exited(processes[0]);
  });

  it('says why at once when the runner could not start', async () => {
    const { app: open, start } = machine(entry, { notStarted: () => '$SHELL is not set' });
    await expect(open().ask(askOf(start('one')))).rejects.toThrow(new Error('No runner started ($SHELL is not set), so no agent can.'));
  });

  it('says how long the path of its socket may be when the reason is about the socket', async () => {
    const { app: open, start } = machine(entry, { notStarted: (socket) => `zsh ended with 1 and nothing answers at ${socket}` });
    await expect(open().ask(askOf(start('one')))).rejects.toThrow('a path of about 100 letters at most.');
  });

  it('leaves with a code of its own on a node that is too old', async () => {
    const oldNode = "data:text/javascript,Object.defineProperty(process, 'version', { value: 'v20.19.5' })";
    const runner = spawn(process.execPath, ['--import', oldNode, entry, path.join(temporaryFolder('runner-'), 'socket')], { stdio: 'ignore' });
    expect(await once(runner, 'exit')).toEqual([NODE_TOO_OLD_EXIT, null]);
  });

  it('goes on with a turn while the app is away, and tells all of it once', async () => {
    const { app: open, start, processes } = machine(entry);
    const before = open();
    await before.start(start('one'));
    await before.send('one', text('wait'));
    await hasBegun(before, 'one');
    before.leave();
    const after = open();
    await after.ready;
    expect(after.holds('one')).toBe(true);
    await after.send('one', text('again'));
    await hasSaid(after, 'one', 'Heard again');
    await stateIs(after, 'one', 'idle');
    expect(isWhole(after.store.lines('one', 0))).toBe(true);
    expect(processes).toHaveLength(1);
    // Nothing it says counts as an end that the first app's leaving asked for.
    await after.send('one', text('hello'));
    await hasSaid(after, 'one', 'Hello there');
    await after.stopAll();
  });

  it('exits once the last turn has ended with no app there, and the next app reads it from the spool', async () => {
    const { userData, app: open, start, processes } = machine(entry);
    const before = open();
    await before.start(start('one'));
    await before.start(start('idle'));
    await before.send('one', text('slow'));
    await hasBegun(before, 'one');
    before.leave();
    await exited(processes[0]);
    const after = open();
    await after.ready;
    expect(saidIn(after, 'one')).toBe('Slow work done');
    expect(after.store.session('one')).toMatchObject({ state: 'closed', reason: 'finished' });
    expect(after.store.session('idle')).toMatchObject({ state: 'closed', reason: 'finished' });
    expect(spoolsIn(userData)).toEqual([]);
  });

  it('stops a turn at the time limit after the app went', async () => {
    const { app: open, start, processes } = machine(entry, { finishLimitMs: 300 });
    const before = open();
    await before.start(start('one'));
    await before.send('one', text('wait'));
    await hasBegun(before, 'one');
    before.leave();
    await exited(processes[0]);
    const after = open();
    await after.ready;
    expect(after.store.session('one')).toMatchObject({ state: 'interrupted', reason: 'time-limit' });
  });

  it('stops every agent at once when told to', async () => {
    const { app: open, start, processes } = machine(entry);
    const app = open();
    await app.start(start('one'));
    await app.send('one', text('wait'));
    await hasBegun(app, 'one');
    await app.stopAll();
    await exited(processes[0]);
    expect(app.store.session('one')).toMatchObject({ state: 'closed', reason: 'stopped' });
  });

  it('marks a session interrupted when the runner is killed, ends its agent, and resumes it in a new one', async () => {
    const { app: open, start, processes } = machine(entry);
    const app = open();
    await app.start(start('one'));
    await app.send('one', text('wait'));
    await hasBegun(app, 'one');
    processes[0].kill('SIGKILL');
    const { copied } = await stateIs(app, 'one', 'interrupted');
    expect(app.holds('one')).toBe(false);
    // Nothing of its group is left: the agent was in it.
    await until(() => { try { process.kill(-(processes[0].pid ?? NaN), 0); return false; } catch { return true; } });

    // The stand-in knows this one from an earlier run, and tells its history again.
    await app.start(start('one', { after: copied, resume: { session: 'kept-session' } }));
    await app.send('one', text('hello'));
    await hasSaid(app, 'one', 'Hello there');
    expect(saidIn(app, 'one')).not.toContain('Running it');
    expect(isWhole(app.store.lines('one', 0))).toBe(true);
    expect(processes).toHaveLength(2);
    await app.stopAll();
  });

  it('marks a session interrupted when its agent dies, and keeps the others', async () => {
    const { app: open, start } = machine(entry);
    const app = open();
    await app.start(start('dies'));
    await app.start(start('lives'));
    await app.send('dies', text('die'));
    expect(await stateIs(app, 'dies', 'interrupted')).toMatchObject({ reason: 'exit code 3' });
    expect(saidIn(app, 'dies')).toBe('Half a sent');
    await until(() => !app.holds('dies'));
    await app.send('lives', text('hello'));
    await hasSaid(app, 'lives', 'Hello there');
    await app.stopAll();
  });

  it('marks a session interrupted when its agent is killed', async () => {
    const { app: open, start, processes } = machine(entry);
    const app = open();
    await app.start(start('one'));
    await app.send('one', text('wait'));
    await hasBegun(app, 'one');
    execFileSync('pkill', ['-KILL', '-P', String(processes[0].pid)]);
    expect(await stateIs(app, 'one', 'interrupted')).toMatchObject({ reason: 'SIGKILL' });
    await app.stopAll();
  });

  it('reads a spool up to a line that a crash cut in half', async () => {
    const { userData, app: open, start, processes } = machine(entry);
    const before = open();
    await before.start(start('one'));
    await before.send('one', text('wait'));
    await hasBegun(before, 'one');
    before.leave();
    processes[0].kill('SIGKILL');
    await exited(processes[0]);
    const file = spoolFile(runnerFolder(userData), 'one');
    const whole = readFileSync(file, 'utf8').trimEnd().split('\n').length - 1;
    appendFileSync(file, '{"order":99,"time":"2026-12-25T00:00:00.000Z","kind":"clo');
    const after = open();
    await after.ready;
    expect(after.store.lines('one', 0)).toHaveLength(whole);
    expect(after.store.session('one')).toMatchObject({ state: 'interrupted' });
    expect(after.warnings).toEqual([]);
  });

  it('lets the runner of another build finish its turn, and starts new work in its own', async () => {
    const { app: open, start, processes } = machine(entry);
    const older = open('one');
    await older.start(start('old'));
    await older.start(start('idle'));
    await older.send('old', text('slow'));
    await hasBegun(older, 'old');
    older.leave();
    const newer = open('two');
    await newer.start(start('new'));
    expect(processes).toHaveLength(2);
    await exited(processes[0]);
    await until(() => !newer.holds('old'));
    expect(saidIn(newer, 'old')).toBe('Slow work done');
    expect(newer.store.session('old')).toMatchObject({ state: 'closed', reason: 'finished' });
    await newer.send('new', text('hello'));
    await hasSaid(newer, 'new', 'Hello there');
    expect(newer.store.lines('old', 0).length).toBeGreaterThan(3);
    await newer.stopAll();
  });

  it('stops an agent that asks while nobody is there, and keeps the question', async () => {
    const { app: open, start, processes } = machine(entry);
    const before = open();
    await before.start(start('one'));
    await before.send('one', text('later'));
    await hasBegun(before, 'one');
    before.leave();
    await exited(processes[0]);
    const after = open();
    await after.ready;
    expect(after.store.session('one')).toMatchObject({ state: 'needs-you', reason: 'question' });
    expect(after.store.openQuestions('one')).toHaveLength(1);
  });

  it('stops an agent that never opens its session, by hand and when the app goes', async () => {
    const { app: open, start, processes } = machine(entry);
    const app = open();
    const stopped = expect(app.start(start('one', { program: silentAfterGreeting }))).rejects.toThrow('stopped as it started');
    await until(() => app.holds('one'));
    await expect(app.send('one', text('hello'))).rejects.toThrow('still starting');
    await app.stop('one');
    await stopped;
    expect(await stateIs(app, 'one', 'closed')).toMatchObject({ reason: 'stopped' });
    void app.start(start('two', { program: silentAfterGreeting })).catch(() => undefined);
    await until(() => app.holds('two'));
    app.leave();
    await exited(processes[0]);
  });

  it.each([
    [1, 'needed'], [2, 'needed'], [1, 'unauthenticated'], [2, 'unauthenticated'],
  ] as const)('says how to sign in when the sign-in of an earlier session has run out, in version %i with a sign-in that is %s', async (protocol, signIn) => {
    const { app: open, start } = machine(entry);
    const app = open();
    const { sandbox, ...rest } = start('one', { resume: { session: 'kept-session' } }, protocol);
    const signedOut = { ...rest, sandbox: { ...sandbox, environment: { ...sandbox.environment, STAND_IN_SIGN_IN: signIn } } };
    const words = 'Stand-in is not signed in. Run this in a terminal: stand-in login';
    await expect(app.start(signedOut)).rejects.toThrow(words);
    await stateIs(app, 'one', 'closed');
    expect(app.store.lines('one', 0)).toContainEqual(expect.objectContaining({ kind: 'closed', reason: 'could-not-start', detail: words }));
    await app.stopAll();
  });

  it('gives up on an agent that does not open its session in time', async () => {
    const { app: open, start } = machine(entry, { finishLimitMs: 60_000, openLimitMs: 100 });
    const app = open();
    await expect(app.start(start('one', { program: silentAfterGreeting }))).rejects.toThrow('did not open the session in 0.1 s');
    await app.stopAll();
  });

  it('hands over the answer to a question asked while the session opens, however long it takes', async () => {
    const { app: open, start } = machine(entry, { finishLimitMs: 60_000, openLimitMs: 1000 });
    const app = open();
    const started = app.start(start('one', { program: asksWhileOpening }));
    const { id } = await questionIn(app, 'one');
    await neverWithin(1500, () => !app.holds('one'));
    await app.answer('one', id, { values: { color: 'red' } });
    await started;
    expect(await stateIs(app, 'one', 'idle')).toMatchObject({ reason: null });
    await app.stopAll();
  });

  it('copies a spool that could not be copied before its session goes on', async () => {
    const { userData, app: open, start } = machine(entry);
    const app = open();
    await app.start(start('one'));
    const { copy } = app.store;
    app.store.copy = () => { throw new Error('the disk is full'); };
    await app.stop('one');
    await until(() => !app.holds('one'));
    await expect(app.catchUp('one')).rejects.toThrow('not in the records yet');
    app.store.copy = copy;
    await app.catchUp('one');
    expect(app.store.session('one')).toMatchObject({ state: 'closed', reason: 'stopped' });
    expect(spoolsIn(userData)).toEqual([]);
    expect(isWhole(app.store.lines('one', 0))).toBe(true);
    await app.stopAll();
  });

  it('keeps a spool until the records it was copied into are flushed to the disk', async () => {
    const { userData, database, app: open, start } = machine(entry);
    const ended = start('one');
    const spool = createSpool(spoolFile(runnerFolder(userData), 'one'), headerOf(ended, ended.project), 0);
    spool.append({ kind: 'closed', reason: 'finished' });
    spool.close();
    // SQLite refuses to flush its log into the file while a read on the connection is unfinished.
    const reading = database.prepare('SELECT name FROM sqlite_schema').iterate();
    reading.next();
    const app = open();
    await app.ready;
    expect(app.store.lines('one', 0)).toHaveLength(1);
    expect(spoolsIn(userData)).toEqual(['one.jsonl']);
    reading.return?.();
    await app.catchUp('one');
    expect(spoolsIn(userData)).toEqual([]);
  });

  it('leaves the spool of a session that is starting alone', async () => {
    const { userData, app: open, start } = machine(entry);
    const app = open();
    await app.ready;
    const beginning = start('one');
    const started = expect(app.start(beginning)).rejects.toThrow('EEXIST');
    await expect(app.start(beginning)).rejects.toThrow('running already');
    // As the runner makes it, before the app has heard whose it is.
    createSpool(spoolFile(runnerFolder(userData), 'one'), headerOf(beginning, beginning.project), 0).close();
    await app.catchUp('one');
    expect(spoolsIn(userData)).toEqual(['one.jsonl']);
    await started;
    await app.stopAll();
  });

  it('has ended what a killed runner left before its session goes on', async () => {
    const { app: open, start, processes } = machine(entry);
    const app = open();
    await app.start(start('one'));
    await app.send('one', text('wait'));
    await hasBegun(app, 'one');
    processes[0].kill('SIGKILL');
    while (app.holds('one')) await nextTurn();
    await app.catchUp('one');
    expect(app.store.session('one')).toMatchObject({ state: 'interrupted' });
  });

  it('leaves the spool of a runner that took no app', async () => {
    const { userData, app: open, start } = machine(entry);
    const first = open();
    await first.start(start('one'));
    // The runner is the first one's, and says so to the second for as long as that asks.
    const second = open();
    await second.ready;
    expect(second.warnings).toEqual([expect.stringContaining('did not answer')]);
    await expect(second.catchUp('one')).rejects.toThrow('not in the records yet');
    expect(spoolsIn(userData)).toEqual(['one.jsonl']);
    await first.stopAll();
  });

  it('stops an agent that comes up after the app went', async () => {
    const { userData, start } = machine(entry);
    const folder = runnerFolder(userData);
    let comesUp: (agent: StartedAgent) => void = () => undefined;
    let isIdle = false;
    const server = runnerServer({
      folder, app: { name: 'dashboard', version: 'one' }, idle: () => { isIdle = true; }, stopScope: () => Promise.resolve(), machineRefusal: () => Promise.resolve(null),
      start: () => new Promise((resolve) => { comesUp = resolve; }),
    });
    server.connect(() => undefined);
    server.receive({ type: 'start', id: 1, start: start('one') });
    server.disconnect();
    const { program, programArguments } = silentAfterGreeting;
    const child = spawn(program, programArguments);
    comesUp({ process: child, ended: new Promise((resolve) => { child.once('exit', (code, signal) => resolve({ code, signal })); }), protection: { isProtected: false, reason: 'a test' } });
    await until(() => isIdle);
    expect(readFileSync(spoolFile(folder, 'one'), 'utf8')).toContain('"reason":"finished"');
  });

  it('hands an answer over when the app goes before the session is open', async () => {
    const { app: open, start, processes } = machine(entry);
    const before = open();
    const answered: AnsweredQuestion = {
      question: { kind: 'question', id: 'q', asks: 'permission', title: 'Remove notes.txt?', choices: [{ id: 'yes', name: 'Allow', effect: 'allow_once' }] },
      answer: { choice: 'yes' },
    };
    void before.start(start('one', { resume: { session: 'kept-session', answered } })).catch(() => undefined);
    await until(() => before.holds('one'));
    before.leave();
    await exited(processes[0]);
    const after = open();
    await after.ready;
    expect(saidIn(after, 'one')).toContain('The answer is: Allow');
  });

  it('keeps the question an agent was stopped at, and hands its answer over on the resume', async () => {
    const { app: open, start, processes } = machine(entry);
    const before = open();
    await before.start(start('one'));
    await before.send('one', text('ask'));
    const { id } = await questionIn(before, 'one');
    before.leave();
    await exited(processes[0]);

    const after = open();
    await after.ready;
    expect(after.store.session('one')).toMatchObject({ state: 'needs-you', reason: 'question' });
    const question = await questionIn(after, 'one');
    expect(question).toMatchObject({ id, asks: 'permission' });
    const { copied = 0 } = after.store.session('one') ?? {};
    await after.start(start('one', { after: copied, resume: { session: 'kept-session', answered: { question, answer: { choice: 'yes' } } } }));
    await hasSaid(after, 'one', 'The answer is: Allow');
    expect(after.store.openQuestions('one')).toEqual([]);
    await after.stopAll();
  });

  it('tells an agent the parts about what it can do, and keeps them out of what the person said', async () => {
    const instructions = [{ text: 'You are main.' }, { text: 'Told in a turn.', needs: 'messageDuringTurn' as const }, { text: 'In a sandbox.', needs: 'sandbox' as const }];
    const place = machine(entry);
    const app = place.app();
    for (const [version, told] of [[1, 'You are main.'], [2, 'You are main.\n\nTold in a turn.']] as const) {
      const session = `version-${version}`;
      await app.start(place.start(session, { instructions }, version));
      await app.send(session, text('told'));
      await hasSaid(app, session, `Ahead: ${told}\n\nThe app said`);
      const said = recordsOf(app, session).flatMap((record) => (record.kind === 'message' && record.who === 'person' ? record.content : []));
      expect(said).toEqual(text('told'));
    }
    await app.stopAll();
  });

  it('answers a question, a form and a cancel for a running agent', async () => {
    const { app: open, start } = machine(entry);
    const app = open();
    await app.start(start('one'));
    await app.send('one', text('ask'));
    await app.answer('one', (await questionIn(app, 'one')).id, { choice: 'no' });
    await hasSaid(app, 'one', 'You chose no');
    await app.send('one', text('form'));
    await app.answer('one', (await questionIn(app, 'one')).id, { values: { color: 'red' } });
    await hasSaid(app, 'one', '"color":"red"');
    await app.send('one', text('wait'));
    await hasBegun(app, 'one');
    await app.cancel('one');
    await until(() => recordsOf(app, 'one').some((record) => record.kind === 'state' && record.stopped === 'cancelled'));
    await app.stop('one');
    expect(await stateIs(app, 'one', 'closed')).toMatchObject({ reason: 'stopped' });
    await app.stopAll();
  });

  it('holds a message during a turn where the agent takes none, and gives it back', async () => {
    const { app: open, start } = machine(entry);
    const app = open();
    await app.start(start('one', {}, 1));
    await app.send('one', text('wait'));
    await hasBegun(app, 'one');
    const held = () => recordsOf(app, 'one').filter((record) => record.kind === 'held');
    await app.send('one', text('hello'));
    await app.send('one', text('model'));
    await until(() => held().length === 2);
    const [first, second] = held();
    await app.withdraw('one', second.id);
    await expect(app.withdraw('one', second.id)).rejects.toThrow('has already read');
    await app.cancel('one');
    await hasSaid(app, 'one', 'Hello there');
    await stateIs(app, 'one', 'idle');
    expect(held().slice(2)).toEqual([{ kind: 'held', id: second.id, isGone: true }, { kind: 'held', id: first.id, isGone: true }]);
    expect(saidIn(app, 'one')).toBe('Hello there');
    await app.stopAll();
  });

  it('leaves a held message with its text to the end of the session when the agent is killed', async () => {
    const { app: open, start, processes } = machine(entry);
    const app = open();
    await app.start(start('one', {}, 1));
    await app.send('one', text('wait'));
    await hasBegun(app, 'one');
    await app.send('one', text('my long message'));
    const held = () => recordsOf(app, 'one').filter((record) => record.kind === 'held');
    await until(() => held().length === 1);
    execFileSync('pkill', ['-KILL', '-P', String(processes[0].pid)]);
    await stateIs(app, 'one', 'interrupted');
    expect(held()).toEqual([{ kind: 'held', id: expect.any(String), content: text('my long message') }]);
    expect(recordsOf(app, 'one').flatMap((record) => (record.kind === 'notice' ? [record.title] : []))).toEqual(['The agent ended']);
    await app.stopAll();
  });

  it('changes the model and the effort of a session, and keeps both for its resume', async () => {
    const environment = { ...process.env, STAND_IN_MODELS: 'small,large' } as Record<string, string>;
    const { app: open, start } = machine(entry, { environment });
    const app = open();
    const { sandbox } = start('one');
    await app.start(start('one', { sandbox: { ...sandbox, environment } }));
    await app.choose('one', 'model', 'large');
    await app.choose('one', 'effort', 'high');
    await expect(app.choose('one', 'model', 'huge')).rejects.toThrow('did not set its option "model"');
    await app.send('one', text('model'));
    await hasSaid(app, 'one', 'On large with high');
    expect(app.store.session('one')).toMatchObject({ model: 'large', effort: 'high' });
    await app.stopAll();
  });

  it('keeps the mode a session has to have when its model changes, and ends one that lost it', async () => {
    const environment = { ...process.env, STAND_IN_MODELS: 'small,slips,sticks' } as Record<string, string>;
    const { app: open, start } = machine(entry, { environment });
    const app = open();
    await app.start(start('one', { options: { mode: 'default' }, sandbox: { ...start('one').sandbox, environment } }));
    const mode = () => recordsOf(app, 'one').flatMap((record) => (record.kind === 'details' ? record.options ?? [] : [])).findLast(({ id }) => id === 'mode');
    await app.choose('one', 'model', 'slips');
    await until(() => app.store.session('one')?.model === 'slips');
    expect(mode()).toMatchObject({ value: 'default' });
    await expect(app.choose('one', 'model', 'sticks')).rejects.toThrow('took away an option');
    expect(await stateIs(app, 'one', 'interrupted')).toMatchObject({ model: 'slips' });
    await app.stopAll();
  });

  it('answers no question itself for an agent without a sandbox, whatever its level', async () => {
    const { app: open, start } = machine(entry);
    const app = open();
    await app.start(start('one', { level: 'go-ahead' }));
    await app.send('one', text('ask'));
    await questionIn(app, 'one');
    expect(saidIn(app, 'one')).toBe('');
    await app.stopAll();
  });

  it('refuses read only without a sandbox, a session that runs already, and one it does not have', async () => {
    const { app: open, start } = machine(entry);
    const app = open();
    await expect(app.start(start('one', { level: 'read-only', sandbox: { ...start('one').sandbox, readOnly: true } }))).rejects.toThrow('Read only is held by the sandbox');
    await app.start(start('two'));
    await expect(app.start(start('two'))).rejects.toThrow('running already');
    await expect(app.send('three', text('hello'))).rejects.toThrow('not running');
    await app.stopAll();
  });

  it('says why an agent could not start, and leaves no spool behind', async () => {
    const { userData, app: open, start } = machine(entry);
    const app = open();
    await expect(app.start(start('one', { resume: { session: 'never-was' } }))).rejects.toThrow('Resource not found');
    expect(await stateIs(app, 'one', 'closed')).toMatchObject({ agentSession: null });
    await until(() => spoolsIn(userData).length === 0);
    await app.stopAll();
  });
});
