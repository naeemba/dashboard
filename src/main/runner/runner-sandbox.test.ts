import { existsSync, readdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { beforeAll, expect, it } from 'vitest';
import { until } from '../../shared/testing/until';
import { isExecutableFile } from '../app/node-on-path';
import { git, useGitTestEnvironment } from '../board/create-task-git-fixture';
import { FIRST_SWITCHES, type SandboxRequest } from '../sandbox/sandbox-request';
import { describeInSandbox, makeWorld, type World } from '../sandbox/sandbox-fixture';
import { temporaryFolder } from '../testing/temporary-folder';
import { runnerSuite } from '../testing/windows-skips';
import { buildRunner, exited, hasBegun, hasSaid, machine, recordsOf, saidIn, stateIs, text, type Machine } from './runner-fixture';
import { runnerFolder, type AgentStart } from './runner-protocol';

useGitTestEnvironment();

let entry = '';
beforeAll(async () => { entry = await buildRunner(); }, 60_000);

// A start of the stand-in agent in the sandbox, in the world's project or worktree.
function protectedStart(world: World, { start, userData }: Machine, session: string, role: 'main' | 'worker', changes: Partial<AgentStart> = {}, request: Partial<SandboxRequest> = {}): AgentStart {
  const { recipe, ...sandbox } = world.request(role, {}, { recordsFolder: runnerFolder(userData), appFolders: [userData], ...request });
  // The home is the world's, where no such agent is.
  return start(session, { project: world.project, sandbox: { ...sandbox, recipe: { ...recipe, folders: [], settings: [] } } as SandboxRequest, ...changes });
}

// Its `main` has changed a file that is closed to a worker, whose branch is behind.
function makeUpdateWorld(): World {
  const world = makeWorld();
  writeFileSync(path.join(world.project, '.agent.json'), '{"new":1}\n');
  git(world.project, 'add', '.agent.json');
  git(world.project, 'commit', '--quiet', '-m', 'newer');
  return world;
}

describeInSandbox('an agent of the runner in the sandbox', () => {
  it('is protected, and goes ahead inside it with nobody asked', async () => {
    const world = makeWorld();
    const place = machine(entry);
    const app = place.app();
    await app.start(protectedStart(world, place, 'one', 'worker', { level: 'go-ahead' }));
    expect(await stateIs(app, 'one', 'idle')).toMatchObject({ role: 'worker', folder: world.worktree, protection: { isProtected: true } });
    await app.send('one', text('ask'));
    await hasSaid(app, 'one', 'You chose yes');
    expect(recordsOf(app, 'one')).toContainEqual(expect.objectContaining({ kind: 'question', answer: { choice: 'yes' }, by: 'app' }));
    // A form asks what only the person knows.
    await app.send('one', text('form'));
    await until(() => app.store.openQuestions('one').length === 1);
    await app.stopAll();
  });

  it('works while the app is closed, and leaves nothing of its sandbox behind', async () => {
    const world = makeWorld();
    const place = machine(entry);
    const before = place.app();
    await before.start(protectedStart(world, place, 'one', 'main'));
    await before.send('one', text('slow'));
    await hasBegun(before, 'one');
    before.leave();
    await exited(place.processes[0]);
    const after = place.app();
    await after.ready;
    expect(after.store.session('one')).toMatchObject({ state: 'closed', reason: 'finished' });
    expect(existsSync(path.join(world.project, '.agent'))).toBe(false);
    expect(readdirSync(runnerFolder(place.userData)).filter((name) => name.startsWith('holds-'))).toEqual([]);
  });

  it('asks the person itself for an update of closed files, whatever the level, and stops the agent after its turn when it has to', async () => {
    const world = makeUpdateWorld();
    const place = machine(entry);
    const app = place.app();
    await app.start(protectedStart(world, place, 'one', 'worker', { level: 'go-ahead' }));
    await app.send('one', text('shell git merge main'));
    await until(() => app.store.openQuestions('one').length === 1);
    const [question] = app.store.openQuestions('one');
    expect(question).toMatchObject({ asks: 'permission', folder: world.worktree, description: expect.stringContaining('+{"new":1}') as string, choices: [{ name: 'Yes, change them' }, { name: 'No' }] });
    await expect(app.answer('one', question.id, { choice: 'maybe' })).rejects.toThrow();
    await app.answer('one', question.id, { choice: 'yes' });
    expect(await stateIs(app, 'one', 'closed')).toMatchObject({ reason: 'finished' });
    expect(saidIn(app, 'one')).toMatch(/\.agent\.json was replaced[\s\S]*code 0/);
    expect(readFileSync(path.join(world.worktree, '.agent.json'), 'utf8')).toBe('{"new":1}\n');
    // Taken away once the agent is gone, a moment after its session says closed.
    await until(() => !readdirSync(runnerFolder(place.userData)).some((name) => name.startsWith('door-')));
  });

  it('keeps such a question when the app goes, and takes the answer when the command is run again', async () => {
    const world = makeUpdateWorld();
    const place = machine(entry);
    const before = place.app();
    await before.start(protectedStart(world, place, 'one', 'worker'));
    await before.send('one', text('shell git merge main & while [ ! -e go ]; do sleep 0.05; done; kill $!'));
    await until(() => before.store.openQuestions('one').length === 1);
    before.leave();
    // The turn goes on without the answer, and ends.
    writeFileSync(path.join(world.worktree, 'go'), '');
    await exited(place.processes[0]);
    const after = place.app();
    await after.ready;
    expect(after.store.session('one')).toMatchObject({ state: 'needs-you', reason: 'question' });
    const [question] = after.store.openQuestions('one');
    const { copied = 0 } = after.store.session('one') ?? {};
    await after.start(protectedStart(world, place, 'one', 'worker', { after: copied, resume: { session: 'kept-session', answered: { question, answer: { choice: 'no' } } } }));
    await hasSaid(after, 'one', 'Go on with your work from there.');
    await stateIs(after, 'one', 'idle');
    await after.send('one', text('shell git merge main'));
    await hasSaid(after, 'one', 'The person said no to this update');
    expect(after.store.openQuestions('one')).toEqual([]);
    await after.stopAll();
  });

  it('ends with a killed runner, and what was made for it is taken away', async () => {
    const world = makeWorld();
    // The library's own folder there outlives a runner that is killed.
    const place = machine(entry, { environment: { ...process.env, TMPDIR: temporaryFolder('killed-') } });
    const app = place.app();
    await app.start(protectedStart(world, place, 'one', 'main'));
    await app.send('one', text('wait'));
    await hasBegun(app, 'one');
    expect(existsSync(path.join(world.project, '.agent'))).toBe(true);
    place.processes[0].kill('SIGKILL');
    await stateIs(app, 'one', 'interrupted');
    app.leave();
    const next = place.app();
    await next.ready;
    expect(existsSync(path.join(world.project, '.agent'))).toBe(false);
  });

  it('is not started at all when its git folder is another project\'s, sandbox or none', async () => {
    const world = makeWorld();
    const place = machine(entry);
    const app = place.app();
    await expect(app.start(protectedStart(world, place, 'one', 'main', {}, { gitFolder: path.join(world.otherProject, '.git') }))).rejects.toThrow('An agent could have changed that');
    expect(app.store.sessions()).toEqual([]);
    await app.stopAll();
  });

  it('is not started in a worktree that is no longer one', async () => {
    const world = makeWorld();
    writeFileSync(path.join(world.worktree, '.git'), `gitdir: ${path.join(world.project, '.git/worktrees/two')}\n`);
    const place = machine(entry);
    const app = place.app();
    await expect(app.start(protectedStart(world, place, 'one', 'worker'))).rejects.toThrow('git has no linked worktree on record');
    await app.stopAll();
  });
});

runnerSuite('an agent on a machine with no sandbox', { timeout: 60_000 }, () => {
  it('runs without one, is marked as not protected with the reason, and asks the person', async () => {
    // Only git on the PATH: no bubblewrap for the runner to find.
    const programs = temporaryFolder('programs-');
    const git = (process.env.PATH ?? '').split(path.delimiter).map((folder) => path.join(folder, 'git')).find(isExecutableFile) ?? '';
    symlinkSync(git, path.join(programs, 'git'));
    const place = machine(entry, { environment: { ...process.env, PATH: programs } });
    const app = place.app();
    const { sandbox } = place.start('one');
    await app.start(place.start('one', { level: 'go-ahead', sandbox: { ...sandbox, switches: FIRST_SWITCHES } }));
    const { protection } = await stateIs(app, 'one', 'idle');
    expect(protection).toEqual({ isProtected: false, reason: expect.stringContaining('The sandbox cannot start') as string });
    await app.send('one', text('ask'));
    await until(() => app.store.openQuestions('one').length === 1);
    // A refusal of its own is no reason to go without.
    await expect(app.start(place.start('three', { sandbox: { ...sandbox, switches: FIRST_SWITCHES, role: 'worker', worktree: place.project } as SandboxRequest }))).rejects.toThrow('git has no linked worktree');
    await expect(app.start(place.start('two', { level: 'read-only', sandbox: { ...sandbox, readOnly: true, switches: FIRST_SWITCHES } }))).rejects.toThrow('Read only is held by the sandbox');
    await app.stopAll();
  });
});
