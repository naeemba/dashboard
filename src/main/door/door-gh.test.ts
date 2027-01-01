import path from 'node:path';
import { beforeAll, expect, it } from 'vitest';
import { git, useGitTestEnvironment } from '../board/create-task-git-fixture';
import { describeInSandbox, write } from '../sandbox/sandbox-fixture';
import { agentShell, buildHelper, makeForgeWorld, script, type ForgeWorld } from './door-fixture';

useGitTestEnvironment();

let helper: string;
beforeAll(async () => { helper = await buildHelper(); }, 60_000);

// A `gh` that says what it was started with. The project's remote leads to `forge.test`.
function makeGhWorld(): ForgeWorld {
  const world = makeForgeWorld();
  script(path.join(world.programs, 'gh'), `for word do echo "word $word"; done
echo "at $(pwd -P)"; echo "host $GH_HOST repository $GH_REPO"
env | sed 's/^/env /'
cat "$GH_CONFIG_DIR/hosts.yml" | sed 's/^/kept /'
for word do case $word in --body-file=*) sed 's/^/text /' "\${word#*=}" ;; esac; done
echo "it went wrong" >&2
exit 3
`);
  write(path.join(world.home, '.config/gh/hosts.yml'), 'the person\'s own\n');
  return world;
}

describeInSandbox('gh from the sandbox', () => {
  it('runs outside, away from the project, with its words, output and exit code', async () => {
    const world = makeGhWorld();
    const { run } = await agentShell(world, helper, 'worker', { more: { environment: { XDG_CONFIG_HOME: path.join(world.home, '.config') } } });
    const { output } = await run('echo "a note" > note.md; gh pr create --title "Two words" -F note.md --base main; echo "code $?"; cat ~/.config/gh/hosts.yml');
    expect(output).toContain('word pr\nword create\nword --title=Two words\nword --body-file=');
    expect(output).toContain('word --base=main\nword --head=one\nword --repo=forge.test/owner/project\n');
    expect(output).toContain('text a note\n');
    expect(output).toContain('host forge.test repository forge.test/owner/project');
    expect(output).not.toContain(`at ${world.worktree}`);
    expect(output).toContain('kept the person\'s own');
    expect(output).toContain('it went wrong\n');
    expect(output).toContain('code 3\n');
    // The agent's own look at the sign-in.
    expect(output).toMatch(/hosts\.yml.*No such file/);
  });

  it('has no token among its variables, which `--jq env` would print', async () => {
    const { run } = await agentShell(makeGhWorld(), helper, 'worker', { more: { environment: { GH_ENTERPRISE_TOKEN: 'the-token', GITHUB_TOKEN: 'another-token' } } });
    const { output } = await run('gh pr view 7 --json title --jq env; env');
    expect(output).toContain('kept     oauth_token: "the-token"');
    expect(output.split('\n').filter((line) => !line.startsWith('kept') && (line.includes('the-token') || line.includes('another-token')))).toEqual([]);
  });

  it('takes a token kept in a variable only to the project\'s own forge', async () => {
    const { run } = await agentShell(makeGhWorld(), helper, 'worker', { more: { environment: { GH_ENTERPRISE_TOKEN: 'the-token' } } });
    const { output } = await run('gh pr view 7 -R elsewhere.test/a/b');
    expect(output).toContain('host elsewhere.test');
    expect(output).not.toContain('the-token');
  });

  it('refuses what would show the sign-in or run a program, and a file closed to the agent', async () => {
    const world = makeGhWorld();
    const { run } = await agentShell(world, helper, 'worker');
    const { output } = await run(`gh auth token; gh pr view --web; gh pr comment 7 --body-file ${world.home}/.ssh/id_test; gh pr comment 7 --body-file none.md; echo "code $?"`);
    expect(output).toContain('gh: this shows or changes the person\'s sign-in, which stays hidden from agents.');
    expect(output).toContain('gh: --web opens a program on the person\'s screen.');
    expect(output).toMatch(/id_test could not be read/);
    expect(output).toMatch(/none\.md could not be read/);
    expect(output).not.toContain('word');
    expect(output).not.toContain('the key');
    expect(output).toContain('code 1');
  });

  it('refuses a file only named, not sent, by a helper of the agent\'s own', async () => {
    const world = makeGhWorld();
    const { run } = await agentShell(world, helper, 'worker');
    const request = JSON.stringify({ type: 'gh', words: ['pr', 'comment', '7', '-F', `${world.home}/.ssh/id_test`], files: {}, branch: 'one' });
    write(path.join(world.worktree, 'own-helper.js'), `
const body = Buffer.from(${JSON.stringify(request)}); const header = Buffer.alloc(5); header.writeUInt32BE(body.length, 1);
const socket = require('net').connect(process.argv[2] + '/s'); socket.write(Buffer.concat([header, body]));
socket.on('data', (data) => { console.log(data.toString()); socket.destroy(); });`);
    const { output } = await run('node own-helper.js "$(dirname "$(command -v gh)")"; ls "$(dirname "$(command -v gh)")/.."');
    expect(output).toContain('there is no file');
    expect(output).not.toContain('the key');
    // Its door is the only thing of the runner's in sight, and is not to be written.
    expect((await run('door=$(dirname "$(command -v gh)"); echo x > "$door/gh"; rm "$door/s"; echo x > "$door/new"; ls "$door"')).output).toMatch(/facts\.json\ngh\ngit\ngit-lfs-files\ngit-programs\ngit-ssh\nglab\ns\n$/);
  });

  it('merges for a worker only with the switch on, and only the branch it was started on', async () => {
    const world = makeGhWorld();
    const off = await agentShell(world, helper, 'worker');
    expect((await off.run('gh pr merge --squash')).output).toContain('gh: merging is switched off for workers, by the sandbox switch workerMerging');
    const on = await agentShell(world, helper, 'worker', { switches: { workerMerging: true } });
    expect((await on.run('gh pr merge --squash')).output).toContain('word merge\nword --squash\nword --repo=forge.test/owner/project\nword --\nword one\n');
    const { output } = await on.run('git symbolic-ref HEAD refs/heads/main; gh pr merge --squash');
    expect(output).toContain('the branch it was started on, one.');
    expect(output).not.toContain('word');
  });

  it('merges for main, and for a worker of a fork by the name gh has for its branch', async () => {
    const world = makeGhWorld();
    const main = await agentShell(world, helper, 'main');
    expect((await main.run('gh pr merge 7 --squash')).output).toContain('word merge\nword --squash\nword --repo=forge.test/owner/project\nword --\nword 7\n');
    // The same owner: the branch of that name in the other repository is somebody else's.
    git(world.project, 'remote', 'add', 'upstream', 'git@forge.test:owner/source.git');
    const worker = await agentShell(world, helper, 'worker', { switches: { workerMerging: true } });
    // A tag of the same name does not hide the branch.
    expect((await worker.run('git tag one; gh pr merge --squash')).output).toContain('word --repo=forge.test/owner/source\nword --\nword owner:one\n');
  });

  it('works on the repository a fork came from, with the fork\'s branch, and reads with pushing off', async () => {
    const world = makeGhWorld();
    git(world.project, 'remote', 'add', 'upstream', 'git@forge.test:source/project.git');
    const { run } = await agentShell(world, helper, 'worker', { switches: { pushing: false } });
    const { output } = await run('gh pr view; gh pr comment 7 -b x; echo "code $?"');
    expect(output).toContain('word --repo=forge.test/source/project\nword --\nword owner:one\n');
    expect(output).toContain('gh: Pushing is switched off for this agent, so nothing left this machine.\ncode 1');
  });
});
