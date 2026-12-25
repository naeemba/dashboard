import { existsSync, readdirSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { beforeAll, expect, it } from 'vitest';
import { until } from '../../shared/testing/until';
import { isExecutableFile } from '../app/node-on-path';
import { FIRST_SWITCHES, type SandboxRequest } from '../sandbox/sandbox-request';
import { describeInSandbox, makeWorld, type World } from '../sandbox/sandbox-fixture';
import { temporaryFolder } from '../testing/temporary-folder';
import { runnerSuite } from '../testing/windows-skips';
import { buildRunner, exited, hasBegun, hasSaid, machine, recordsOf, stateIs, text, type Machine } from './runner-fixture';
import { runnerFolder, type AgentStart } from './runner-protocol';

let entry = '';
beforeAll(async () => { entry = await buildRunner(); }, 60_000);

// A start of the stand-in agent in the sandbox, in the world's project or worktree.
function protectedStart(world: World, { start, userData }: Machine, session: string, role: 'main' | 'worker', changes: Partial<AgentStart> = {}, request: Partial<SandboxRequest> = {}): AgentStart {
  const { recipe, ...sandbox } = world.request(role, {}, { recordsFolder: runnerFolder(userData), appFolders: [userData], ...request });
  // The home is the world's, where no such agent is.
  return start(session, { project: world.project, sandbox: { ...sandbox, recipe: { ...recipe, folders: [], settings: [] } } as SandboxRequest, ...changes });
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

runnerSuite('an agent on a machine with no sandbox', () => {
  // Only git on the PATH: no bubblewrap for the runner to find.
  const programs = temporaryFolder('programs-');
  // Not in the suite's own body, which runs where the suite is skipped too.
  beforeAll(() => {
    const git = (process.env.PATH ?? '').split(path.delimiter).map((folder) => path.join(folder, 'git')).find(isExecutableFile) ?? '';
    symlinkSync(git, path.join(programs, 'git'));
  });
  const bare = { ...process.env, PATH: programs };

  it('runs without one, is marked as not protected with the reason, and asks the person', async () => {
    const place = machine(entry, { environment: bare });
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
