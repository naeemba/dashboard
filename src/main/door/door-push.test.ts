import path from 'node:path';
import { beforeAll, expect, it } from 'vitest';
import { git, useGitTestEnvironment } from '../board/create-task-git-fixture';
import { describeInSandbox, write } from '../sandbox/sandbox-fixture';
import { agentShell, buildHelper, COMMIT, makeForgeWorld, script, serveOverHttp } from './door-fixture';

useGitTestEnvironment();

let helper = '';
beforeAll(async () => { helper = await buildHelper(); }, 60_000);

const OTHER = 'git@forge.test:other/project.git';

describeInSandbox('a push from the sandbox', () => {
  it('goes over ssh with the person\'s key, which the agent cannot read, and is git\'s own to look at', async () => {
    const world = makeForgeWorld();
    const { run } = await agentShell(world, helper, 'worker');
    const { output, code } = await run(`cat ~/.ssh/id_test; ${COMMIT} && git push -u origin HEAD; echo "code $?"; git status -sb | head -1; git push; git fetch origin && git log -1 --format=%s origin/one`);
    expect(output).toContain('No such file');
    expect(output).toContain('To forge.test:owner/project.git\n * [new branch]      HEAD -> one');
    expect(output).toContain('branch \'one\' set up to track \'origin/one\'.\ncode 0');
    expect(output).toContain('## one...origin/one\n');
    expect(output).toContain('Everything up-to-date');
    expect(output).toMatch(/\ntwo\n$/);
    expect(code).toBe(0);
    expect(git(world.remote, 'log', '-1', '--format=%s', 'one')).toBe('two');
    expect(git(world.project, 'config', 'branch.one.merge')).toBe('refs/heads/one');
    // Nothing of what the agent typed is in what ran outside.
    expect(world.sshCalls()[0]).toBe('git@forge.test git-receive-pack \'owner/project.git\'');
  });

  it('goes over http with the person\'s password', async () => {
    const world = makeForgeWorld();
    const address = await serveOverHttp(world);
    git(world.project, 'remote', 'set-url', 'origin', address);
    const { run } = await agentShell(world, helper, 'worker');
    const { output } = await run(`${COMMIT}; git push origin one; echo "code $?"; git commit -q --amend -m three; git push origin one; git push --force-with-lease origin one; git fetch origin; git ls-remote origin; cat ~/.git-credentials`);
    expect(output).toContain(`To ${address}\n * [new branch]      one -> one\ncode 0`);
    expect(output).toContain('[rejected]');
    expect(output).toContain('(forced update)');
    expect(output).toContain('refs/heads/one');
    expect(output).not.toContain('the-password');
    expect(git(world.remote, 'log', '-1', '--format=%s', 'one')).toBe('three');
  });

  it('goes over http with a lease on a branch whose name has a letter outside ASCII', async () => {
    const world = makeForgeWorld();
    git(world.project, 'remote', 'set-url', 'origin', await serveOverHttp(world));
    git(world.worktree, 'switch', '--quiet', '-c', 'café');
    const { run } = await agentShell(world, helper, 'worker');
    const { output } = await run(`${COMMIT}; git push origin HEAD:refs/heads/café; git commit -q --amend -m three; git push --force-with-lease origin HEAD:refs/heads/café; echo "code $?"`);
    expect(output).toMatch(/\(forced update\)\ncode 0\n$/);
    expect(git(world.remote, 'log', '-1', '--format=%s', 'café')).toBe('three');
  });

  it.each(['ssh', 'http'])('goes for a worker only to the branch it was started on, over %s', async (way) => {
    const world = makeForgeWorld();
    if (way === 'http') git(world.project, 'remote', 'set-url', 'origin', await serveOverHttp(world));
    git(world.project, 'push', '--quiet', world.remote, 'main:add-search');
    const { run } = await agentShell(world, helper, 'worker');
    const refused = ['HEAD:add-search', ':add-search', 'HEAD:refs/tags/v1', 'HEAD:one HEAD:add-search'];
    const { output } = await run(`${COMMIT}; ${refused.map((words) => `git push origin ${words}; echo "code $?"`).join('; ')}; git switch -q -c two; git push origin two; echo "code $?"`);
    expect(output.match(/git: a worker pushes only to the branch it was started on, one, and not to refs\/(heads\/(add-search|two)|tags\/v1)\./g)).toHaveLength(5);
    expect(output.match(/^code (?!0$)\d+$/gm)).toHaveLength(5);
    expect(git(world.remote, 'for-each-ref', '--format=%(refname) %(subject)')).toBe('refs/heads/add-search start\nrefs/heads/main start');
    expect((await run('git push origin two:one && git push origin :one; echo "code $?"')).output).toMatch(/two -> one\n[^]*\[deleted\] +one\n[^]*code 0\n$/);
  });

  it('leaves out a tag, a signature and another branch that the person\'s settings add to a worker\'s push', async () => {
    const world = makeForgeWorld();
    git(world.project, 'push', '--quiet', world.remote, 'main:add-search', 'main:one');
    git(world.project, 'config', 'push.followTags', 'true');
    git(world.project, 'config', 'push.gpgSign', 'if-asked');
    git(world.project, 'config', 'push.default', 'matching');
    git(world.remote, 'config', 'receive.certNonceSeed', 'seed');
    git(world.project, 'branch', 'add-search', git(world.worktree, 'commit-tree', '-p', 'main', '-m', 'unpushed', 'main^{tree}'));
    const { run } = await agentShell(world, helper, 'worker');
    expect((await run(`${COMMIT}; git tag -a v1 -m v1; git push; echo "code $?"`)).output).toContain('code 0');
    expect(git(world.remote, 'for-each-ref', '--format=%(refname) %(subject)')).toBe('refs/heads/add-search start\nrefs/heads/main start\nrefs/heads/one two');
  });

  it.each(['ssh', 'http'])('goes nowhere for a worker started on no branch, and anywhere for main, over %s', async (way) => {
    const world = makeForgeWorld();
    if (way === 'http') git(world.project, 'remote', 'set-url', 'origin', await serveOverHttp(world));
    git(world.worktree, 'switch', '--quiet', '--detach');
    const { run } = await agentShell(world, helper, 'worker');
    expect((await run('git push origin HEAD:refs/heads/one')).output).toContain('git: a worker pushes only to the branch it was started on, and this one was started on none.');
    const main = await agentShell(world, helper, 'main');
    expect((await main.run('git push origin main:two main:refs/tags/v1 && git push origin :two; echo "code $?"')).output).toContain('code 0');
    expect(git(world.remote, 'for-each-ref', '--format=%(refname)')).toBe('refs/heads/main\nrefs/tags/v1');
  });

  it('runs the project\'s push hook inside, and skips it for --no-verify', async () => {
    const world = makeForgeWorld();
    script(path.join(world.project, '.git/hooks/pre-push'), 'echo "hook sees $(cat ~/.ssh/id_test 2>&1)"\nexit 1\n');
    const { run } = await agentShell(world, helper, 'worker');
    const { output } = await run(`${COMMIT}; git push origin one; echo "first $?"; git push --no-verify origin one; echo "second $?"`);
    expect(output).toMatch(/hook sees cat: .*No such file/);
    expect(output).toContain('error: failed to push some refs');
    expect(output).toContain('first 1');
    expect(output).toContain('second 0');
  });

  it('is refused in one line with pushing off, while a fetch goes on', async () => {
    const world = makeForgeWorld();
    const { run } = await agentShell(world, helper, 'worker', { switches: { pushing: false } });
    const { output } = await run('git push origin one; echo "push $?"; git fetch origin; echo "fetch $?"');
    expect(output).toBe('git: Pushing is switched off for this agent, so nothing left this machine.\npush 1\nfetch 0\n');
  });

  it('goes only where the closed config says', async () => {
    const world = makeForgeWorld();
    const { run } = await agentShell(world, helper, 'worker');
    const { output } = await run(`git push ${OTHER} one; git -c remote.origin.url=${OTHER} push origin one; echo "code $?"`);
    expect(output.split(`git: ${OTHER} is no remote or submodule in the project's git settings, so an agent does not push there.`)).toHaveLength(3);
    expect(output).toContain('code 128');
    expect(world.sshCalls().filter((call) => call.includes('other/'))).toEqual([]);
  });

  it('takes no program or address from what an agent can write', async () => {
    const world = makeForgeWorld();
    const mark = path.join(world.home, 'ran');
    // A file the project tracks and its config includes.
    git(world.project, 'config', 'include.path', '../.shared-config');
    write(path.join(world.project, '.shared-config'), `[core]\n\tsshCommand = touch ${mark};\n[remote "evil"]\n\turl = ${OTHER}\n`);
    const { run } = await agentShell(world, helper, 'main');
    const { output } = await run('git -c core.sshCommand="touch ran-inside;" push origin main; git push evil main; ls ~/ran ran-inside');
    expect(output).toContain('Everything up-to-date');
    expect(output).toContain(`${OTHER} is no remote or submodule in the project's git settings`);
    expect(output).toMatch(/ran-inside.*No such file/);
    expect(output).toMatch(/home\/ran.*No such file/);
  });

  it('leaves another repository of the agent\'s to git', async () => {
    const world = makeForgeWorld();
    const { run } = await agentShell(world, helper, 'worker');
    const { output, code } = await run('git init -q --bare t/bare && git clone -q t/bare t/clone 2>/dev/null; cd t/clone && git commit -q --allow-empty -m x && git push -q origin HEAD && git ls-remote origin');
    expect(output).toContain('refs/heads/');
    expect(code).toBe(0);
  });
});
