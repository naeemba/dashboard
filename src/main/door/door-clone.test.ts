import path from 'node:path';
import { beforeAll, expect, it } from 'vitest';
import { git, useGitTestEnvironment } from '../board/create-task-git-fixture';
import { describeInSandbox, write } from '../sandbox/sandbox-fixture';
import { addForgeRepository, agentShell, buildHelper, COMMIT, makeForgeWorld, script, serveOverHttp, type ForgeWorld } from './door-fixture';

useGitTestEnvironment();

let helper = '';
beforeAll(async () => { helper = await buildHelper(); }, 60_000);

// The project with a submodule, which the person has checked out in its folder and not in the worktree.
function addSubmodule(world: ForgeWorld, address: string): void {
  git(world.project, '-c', 'protocol.file.allow=always', 'submodule', '--quiet', 'add', path.join(world.base, 'owner/library.git'), 'library');
  git(world.project, 'config', '--file', '.gitmodules', 'submodule.library.url', address);
  git(world.project, 'submodule', '--quiet', 'sync');
  git(world.project, 'commit', '--quiet', '--all', '-m', 'library');
  git(world.worktree, 'merge', '--quiet', 'main');
}

describeInSandbox('a clone from the sandbox', () => {
  it('reads a private repository beside the project\'s over ssh, and so does each later fetch in it', async () => {
    const world = makeForgeWorld();
    const library = addForgeRepository(world, 'library');
    const { run } = await agentShell(world, helper, 'worker');
    const { output } = await run('git clone -q git@forge.test:owner/library.git t && cd t && git log -1 --format=%s && git config --list --local && git fetch origin && git pull -q && git ls-remote ssh://git@forge.test/owner/library.git; echo "code $?"');
    expect(output).toMatch(/^start of library\n/);
    expect(output).toContain('remote.origin.url=git@forge.test:owner/library.git\n');
    // The person can use the clone too, where no helper is.
    expect(output).not.toMatch(/vcs|door/);
    expect(output).toContain(`${git(library, 'rev-parse', 'main')}\trefs/heads/main\ncode 0`);
    expect(world.sshCalls()).toContain('-o SendEnv=GIT_PROTOCOL git@forge.test git-upload-pack \'owner/library.git\'');
  });

  it('reads one over http with the person\'s password, which the agent does not see', async () => {
    const world = makeForgeWorld();
    const address = await serveOverHttp(world);
    addForgeRepository(world, 'library');
    git(world.project, 'remote', 'set-url', 'origin', address);
    const { run } = await agentShell(world, helper, 'worker');
    const { output } = await run(`git clone ${address.replace('remote.git', 'owner/library.git')} t && cd t && git log -1 --format=%s && git fetch origin; echo "code $?"; git config --get-all remote.origin.url`);
    expect(output).toContain('start of library\ncode 0');
    expect(output).not.toContain('the-password');
  });

  it('is not where an agent pushes', async () => {
    const world = makeForgeWorld();
    const address = await serveOverHttp(world);
    const library = addForgeRepository(world, 'library');
    git(world.project, 'remote', 'add', 'web', address);
    const { run } = await agentShell(world, helper, 'worker');
    const clone = (from: string, to: string): string => `(git clone -q ${from} ${to} && cd ${to} && ${COMMIT} && git push origin HEAD; echo "code $?")`;
    const { output } = await run(`${clone('git@forge.test:owner/library.git', 't')}; ${clone(address.replace('remote.git', 'owner/library.git'), 'u')}`);
    expect(output.match(/is no remote or submodule in the project's git settings, so an agent does not push there/g)).toHaveLength(2);
    expect(output.match(/code 128|code 1\b/g)).toHaveLength(2);
    expect(git(library, 'log', '-1', '--format=%s', 'main')).toBe('start of library');
  });

  it('of the project itself pushes over http only from the project\'s folder', async () => {
    const world = makeForgeWorld();
    const address = await serveOverHttp(world);
    git(world.project, 'remote', 'set-url', 'origin', address);
    const { run } = await agentShell(world, helper, 'main');
    const push = (folder: string, branch: string): string => `(git clone -q ${address} ${folder} && cd ${folder} && ${COMMIT} && git push origin HEAD:refs/heads/${branch}; echo "${branch} $?")`;
    const { output } = await run(`${push('t', 'inside')}; elsewhere=$(mktemp -d); ${push('$elsewhere/t', 'outside')}; rm -rf "$elsewhere"`);
    expect(output).toContain('inside 0');
    expect(output).toContain('git: the app pushes over http only from the project\'s folder');
    expect(git(world.remote, 'branch', '--list', 'inside', 'outside')).toBe('inside');
  });

  it('of another host is git\'s own, with no sign-in', async () => {
    const world = makeForgeWorld();
    const address = await serveOverHttp(world);
    const { run } = await agentShell(world, helper, 'worker');
    script(path.join(world.programs, 'plain-ssh'), 'echo "plain ssh $*"  >&2; exit 1\n');
    const { output } = await run(`git clone ${address} t; GIT_SSH_COMMAND=${path.join(world.programs, 'plain-ssh')} git clone git@elsewhere.test:owner/library.git t; git clone git@elsewhere.test:owner/library.git t`);
    expect(output).toContain('could not read Username');
    expect(output).toContain('plain ssh git@elsewhere.test git-upload-pack \'owner/library.git\'');
    // The person's own `core.sshCommand`, whose key the sandbox hides.
    expect(output).toContain('Permission denied (publickey).');
    // `-G` asks for the settings of the project's host, and connects to none.
    expect(world.sshCalls().filter((call) => !call.startsWith('-G '))).toEqual([]);
  });
});

describeInSandbox('a submodule in the sandbox', () => {
  it('is checked out, fetched and pushed over ssh', async () => {
    const world = makeForgeWorld();
    const library = addForgeRepository(world, 'library');
    addSubmodule(world, 'git@forge.test:owner/library.git');
    const { run } = await agentShell(world, helper, 'worker');
    const { output } = await run(`git submodule update --init 2>&1; cd library && git switch -q -c one && ${COMMIT} && git push origin HEAD:two; git fetch origin && git push -u origin one; echo "code $?"; cd .. && git fetch --recurse-submodules; echo "code $?"`);
    expect(output).toContain('Submodule path \'library\': checked out');
    // A submodule can be a project with cards of its own.
    expect(output).toContain('the branch it was started on, one, and not to refs/heads/two');
    expect(output).toContain('To forge.test:owner/library.git\n * [new branch]      one -> one');
    expect(output.match(/code 0/g)).toHaveLength(2);
    expect(git(library, 'log', '-1', '--format=%s', 'one')).toBe('two');
  });

  it('is checked out and pushed over http', async () => {
    const world = makeForgeWorld();
    const address = (await serveOverHttp(world)).replace('remote.git', 'owner/library.git');
    const library = addForgeRepository(world, 'library');
    addSubmodule(world, address);
    const { run } = await agentShell(world, helper, 'worker');
    const { output } = await run(`git submodule update --init 2>&1; cd library && ${COMMIT} && git push origin HEAD:refs/heads/one; echo "code $?"`);
    expect(output).toContain(`To ${address}\n * [new branch]      HEAD -> one\ncode 0`);
    expect(git(library, 'log', '-1', '--format=%s', 'one')).toBe('two');
  });

  it('that an agent names itself is read and not pushed', async () => {
    const world = makeForgeWorld();
    addForgeRepository(world, 'library');
    const { run } = await agentShell(world, helper, 'main');
    write(path.join(world.project, '.gitmodules'), '');
    const { output } = await run(`git submodule add -q git@forge.test:owner/library.git library; cd library && ${COMMIT} && git push origin HEAD; echo "code $?"`);
    expect(output).toContain('so an agent does not push there');
    expect(output).toContain('code 128');
  });
});
