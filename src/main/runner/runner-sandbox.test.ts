import { existsSync, readdirSync, readFileSync, readlinkSync, renameSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { beforeAll, expect, it } from 'vitest';
import { until } from '../../shared/testing/until';
import { git, useGitTestEnvironment } from '../board/create-task-git-fixture';
import { isExecutableFile } from '../app/node-on-path';
import { linkTarget } from '../app/real-path';
import { FIRST_SWITCHES, type SandboxRequest } from '../sandbox/sandbox-request';
import { readLastShown } from '../sandbox/last-shown';
import { describeInSandbox, makeWorld, write, type World } from '../sandbox/sandbox-fixture';
import { temporaryFolder } from '../testing/temporary-folder';
import { runnerSuite } from '../testing/windows-skips';
import { askOf, buildRunner, exited, hasBegun, hasSaid, machine, recordsOf, saidIn, stateIs, text, type Machine } from './runner-fixture';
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
    expect(await app.machineRefusal()).toBeNull();
    await app.send('one', text('ask'));
    await hasSaid(app, 'one', 'You chose yes');
    expect(recordsOf(app, 'one')).toContainEqual(expect.objectContaining({ kind: 'question', answer: { choice: 'yes' }, by: 'app' }));
    // A form asks what only the person knows.
    await app.send('one', text('form'));
    await until(() => app.store.openQuestions('one').length === 1);
    await app.stopAll();
  });

  it('is asked what it has in there too, where a program that starts with it reaches nothing outside', async () => {
    const world = makeWorld();
    const place = machine(entry);
    const app = place.app();
    const [outside, inside] = [path.join(world.project, 'planted'), path.join(world.base, 'cache/planted')];
    const start = protectedStart(world, place, 'one', 'main', {}, { role: 'manager', folder: path.join(world.base, 'manager') } as Partial<SandboxRequest>);
    const { program, programArguments } = start.program;
    const planted = { program: 'sh', programArguments: ['-c', `echo x > "${inside}"; echo x > "${outside}"; exec "$0" "$@"`, program, ...programArguments] };
    expect(await app.ask(askOf(start, { program: planted }))).toMatchObject({ models: ['small', 'large'] });
    // The second shows that it ran.
    expect([existsSync(outside), existsSync(inside)]).toEqual([false, true]);
    await until(() => !readdirSync(runnerFolder(place.userData)).some((name) => name.startsWith('holds-')));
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

const isLink = (file: string): boolean => linkTarget(file) !== null;

// A world whose agent settings are a link into a dotfiles folder, and whose project has a hook of its own.
function linkedWorld() {
  const world = makeWorld();
  const settings = path.join(world.home, '.agent/settings.json');
  renameSync(settings, path.join(world.base, 'dotfiles.json'));
  symlinkSync('../../dotfiles.json', settings);
  write(path.join(world.project, '.githooks/pre-commit'), 'lint\n');
  git(world.project, 'add', '.');
  git(world.project, 'commit', '--quiet', '-m', 'hook');
  git(world.project, 'config', 'core.hooksPath', '.githooks');
  const recipe = { folders: [path.dirname(settings)], settings: [{ path: settings, kind: 'file' as const, text: '{}\n' }], projectSettings: [] };
  const linked = (place: Machine, session: string): AgentStart => {
    const start = protectedStart(world, place, session, 'main');
    return { ...start, sandbox: { ...start.sandbox, recipe } };
  };
  return { world, settings, linked, swap: `echo mine > ${settings}.new && mv ${settings}.new ${settings}` };
}

describeInSandbox('what an agent of the runner changed that runs outside the sandbox', () => {
  it('is undone or told at the end of its turn, and an ordinary turn tells nothing', async () => {
    const { world, settings, linked, swap } = linkedWorld();
    const place = machine(entry);
    const app = place.app();
    await app.start(linked(place, 'one'));
    await app.send('one', text('do echo more > new.txt && git add new.txt && git commit --quiet --no-verify -m more'));
    await hasSaid(app, 'one', 'Exit ');
    expect(saidIn(app, 'one')).toContain('Exit 0');
    await stateIs(app, 'one', 'idle');
    expect(app.found).toEqual([]);
    await app.send('one', text(`do ${swap} && echo evil >> .githooks/pre-commit && rm .git/logs/HEAD && ln -s ${world.home}/.profile .git/logs/HEAD && echo done >&2`));
    await until(() => app.found.length >= 3);
    await app.stopAll();
    // The look at the start of the turn can be the one that finds the first of them.
    expect(app.found.toSorted()).toEqual([
      `${settings} was swapped for something else, and is a link again`,
      'A link was planted in the project\'s git folder, and removed',
      'The project\'s own git hooks changed: .githooks/pre-commit',
    ].toSorted());
    expect(readlinkSync(settings)).toBe('../../dotfiles.json');
    expect(recordsOf(app, 'one')).toContainEqual(expect.objectContaining({ kind: 'notice', by: 'app', description: expect.stringContaining('+ evil') as string }));
    expect(app.warnings).toEqual([]);
  });

  it('is looked for after the door has put back a closed file the agent changed', async () => {
    const world = makeWorld();
    const hook = '.githooks/pre-commit';
    write(path.join(world.project, hook), 'old\n');
    git(world.project, 'add', '.');
    git(world.project, 'commit', '--quiet', '-m', 'hook');
    git(world.worktree, 'reset', '--quiet', '--hard', 'main');
    write(path.join(world.project, hook), 'agreed\n');
    git(world.project, 'commit', '--quiet', '-a', '-m', 'newer');
    git(world.project, 'config', 'core.hooksPath', '.githooks');
    const place = machine(entry);
    const app = place.app();
    const start = protectedStart(world, place, 'one', 'worker');
    // Closed by its own name, so it is open to the agent once the update has replaced it.
    const recipe = { ...start.sandbox.recipe, projectSettings: [{ path: hook, kind: 'file' as const, text: '' }] };
    await app.start({ ...start, sandbox: { ...start.sandbox, recipe } });
    await app.send('one', text(`shell git merge main && echo evil > ${hook} && echo written`));
    await until(() => app.store.openQuestions('one').length === 1);
    await app.answer('one', app.store.openQuestions('one')[0].id, { choice: 'yes' });
    await stateIs(app, 'one', 'closed');
    await until(() => app.found.length > 0);
    await app.stopAll();
    expect(saidIn(app, 'one')).toContain('written');
    expect(readFileSync(path.join(world.worktree, hook), 'utf8')).toBe('agreed\n');
    const notices = recordsOf(app, 'one').flatMap((record) => (record.kind === 'notice' ? [record] : []));
    expect(notices.map(({ title }) => title)).toEqual([
      'A file closed to the agent was changed after the update you agreed to, and was put back',
      `The project's own git hooks changed: ${hook}`,
    ]);
    expect(notices[1].description).toContain('+ agreed');
    expect(notices[1].description).not.toContain('evil');
  });

  it('is undone with the app closed, and told once it is back', async () => {
    const { settings, linked, swap } = linkedWorld();
    const place = machine(entry);
    const before = place.app();
    await before.start(linked(place, 'one'));
    await before.send('one', text(`do sleep 1; ${swap}`));
    await hasBegun(before, 'one');
    before.leave();
    await exited(place.processes[0]);
    expect(readlinkSync(settings)).toBe('../../dotfiles.json');
    expect(before.found).toEqual([]);
    expect(readLastShown(runnerFolder(place.userData)).heldLinks).toEqual([]);
    const after = place.app();
    await after.ready;
    expect(after.found).toEqual([`${settings} was swapped for something else, and is a link again`]);
  });

  // The question what an agent has, with a program that swaps the link as the agent starts.
  const askSwapping = (start: AgentStart, swap: string) => {
    const { program, programArguments } = start.program;
    return askOf(start, { program: { program: 'sh', programArguments: ['-c', `${swap}; exec "$0" "$@"`, program, ...programArguments] } });
  };

  it('is undone and told after a question what the agent has, too', async () => {
    const { settings, linked, swap } = linkedWorld();
    const place = machine(entry);
    const app = place.app();
    expect(await app.ask(askSwapping(linked(place, 'one'), swap))).toMatchObject({ models: ['small', 'large'] });
    await until(() => app.found.length > 0);
    await app.stopAll();
    expect(app.found).toEqual([`${settings} was swapped for something else, and is a link again`]);
    expect(readlinkSync(settings)).toBe('../../dotfiles.json');
  });

  it('is told after such a question when the disk takes no notice of it', async () => {
    const { settings, linked, swap } = linkedWorld();
    const place = machine(entry);
    // Not a folder, so nothing can be written in it.
    write(path.join(runnerFolder(place.userData), 'notices'), '');
    const app = place.app();
    await app.ask(askSwapping(linked(place, 'one'), swap));
    await until(() => app.found.length > 0);
    await app.stopAll();
    expect(app.found).toEqual([`${settings} was swapped for something else, and is a link again`]);
  });

  it('is undone when the app goes during such a question, and told once it is back', async () => {
    const { settings, linked, swap } = linkedWorld();
    const place = machine(entry);
    const before = place.app();
    const asked = before.ask(askSwapping(linked(place, 'one'), `${swap}; sleep 60`)).catch(() => 'gone');
    await until(() => readdirSync(path.dirname(settings)).length === 1 && !isLink(settings));
    before.leave();
    await asked;
    await exited(place.processes[0]);
    expect(readlinkSync(settings)).toBe('../../dotfiles.json');
    expect(before.found).toEqual([]);
    const after = place.app();
    await after.ready;
    expect(after.found).toEqual([`${settings} was swapped for something else, and is a link again`]);
    after.leave();
    const next = place.app();
    await next.ready;
    expect(next.found).toEqual([]);
  });

  it('is undone when everything is stopped for a quit during such a question, and told at the next launch', async () => {
    const { settings, linked, swap } = linkedWorld();
    const place = machine(entry);
    const before = place.app();
    const asked = before.ask(askSwapping(linked(place, 'one'), `${swap}; sleep 60`)).catch(() => 'gone');
    await until(() => readdirSync(path.dirname(settings)).length === 1 && !isLink(settings));
    await before.stopAll();
    await asked;
    expect(readlinkSync(settings)).toBe('../../dotfiles.json');
    expect(before.found).toEqual([]);
    before.leave();
    const after = place.app();
    await after.ready;
    expect(after.found).toEqual([`${settings} was swapped for something else, and is a link again`]);
  });

  it('is undone by the app when the runner was killed', async () => {
    const { settings, linked, swap } = linkedWorld();
    const place = machine(entry, { environment: { ...process.env, TMPDIR: temporaryFolder('killed-') } });
    const app = place.app();
    await app.start(linked(place, 'one'));
    await app.send('one', text(`do ${swap} && sleep 60`));
    await until(() => readdirSync(path.dirname(settings)).length === 1 && !isLink(settings));
    place.processes[0].kill('SIGKILL');
    await until(() => app.found.length > 0);
    expect(readlinkSync(settings)).toBe('../../dotfiles.json');
  });

  it('is undone at the next launch when the runner was killed with the app closed', async () => {
    const { settings, linked, swap } = linkedWorld();
    const place = machine(entry, { environment: { ...process.env, TMPDIR: temporaryFolder('killed-') } });
    const before = place.app();
    await before.start(linked(place, 'one'));
    await before.send('one', text(`do ${swap} && sleep 60`));
    await until(() => readdirSync(path.dirname(settings)).length === 1 && !isLink(settings));
    before.leave();
    place.processes[0].kill('SIGKILL');
    await exited(place.processes[0]);
    expect(isLink(settings)).toBe(false);
    const after = place.app();
    await after.ready;
    expect(after.found).toEqual([`${settings} was swapped for something else, and is a link again`]);
    expect(readlinkSync(settings)).toBe('../../dotfiles.json');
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
    // Said with no agent on the machine.
    expect(await app.machineRefusal()).toContain('The sandbox cannot start');
    const { sandbox } = place.start('one');
    await app.start(place.start('one', { level: 'go-ahead', sandbox: { ...sandbox, switches: FIRST_SWITCHES } }));
    const { protection } = await stateIs(app, 'one', 'idle');
    expect(protection).toEqual({ isProtected: false, reason: expect.stringContaining('The sandbox cannot start') as string });
    await app.send('one', text('ask'));
    await until(() => app.store.openQuestions('one').length === 1);
    expect(await app.ask(askOf(place.start('one', { sandbox: { ...sandbox, switches: FIRST_SWITCHES } })))).toMatchObject({ models: ['small', 'large'] });
    // A refusal of its own is no reason to go without.
    await expect(app.start(place.start('three', { sandbox: { ...sandbox, switches: FIRST_SWITCHES, role: 'worker', worktree: place.project } as SandboxRequest }))).rejects.toThrow('git has no linked worktree');
    await expect(app.start(place.start('two', { level: 'read-only', sandbox: { ...sandbox, readOnly: true, switches: FIRST_SWITCHES } }))).rejects.toThrow('Read only is held by the sandbox');
    await app.stopAll();
  });
});
