import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readlinkSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { beforeAll, expect, it, vi } from 'vitest';
import { git, useGitTestEnvironment } from '../board/create-task-git-fixture';
import { describeInSandbox, write } from '../sandbox/sandbox-fixture';
import { temporaryFolder } from '../testing/temporary-folder';
import { agentShell, buildHelper, makeForgeWorld, script, type ForgeWorld } from './door-fixture';
import type { AgentPorts } from './person-asked';

// Rule 7 in docs/research/v3-trial.md: an update that changes a file closed to the agent.

useGitTestEnvironment();

let helper: string;
beforeAll(async () => { helper = await buildHelper(); }, 60_000);

type Written = Record<string, string>;
function commit(folder: string, message: string, files: Written): string {
  for (const [name, text] of Object.entries(files)) write(path.join(folder, name), text);
  git(folder, 'add', '-A', '-f', ...Object.keys(files));
  git(folder, 'commit', '--quiet', '-m', message);
  return git(folder, 'rev-parse', 'HEAD').trim();
}

// The worktree `one` with its settings, and a newer `main` on the remote that changes them.
function makeUpdateWorld(newer: Written = { '.agent/rules.md': 'new rule\n', 'code.txt': 'new code\n' }): ForgeWorld & { read(name: string): string } {
  const world = makeForgeWorld();
  const first = commit(world.project, 'settings', { '.agent/rules.md': 'old rule\n', '.agent/tracked.md': 'tracked\n', '.agent.json': '{"old":1}\n', 'code.txt': 'old code\n' });
  git(world.worktree, 'reset', '--quiet', '--hard', first);
  commit(world.project, 'newer', newer);
  git(world.project, 'push', '--quiet', world.remote, 'main');
  return { ...world, read: (name) => readFileSync(path.join(world.worktree, name), 'utf8') };
}
const yes = (): Promise<boolean> => Promise.resolve(true);
type Question = Parameters<AgentPorts['ask']>[0];

describeInSandbox('an update that changes files closed to the agent', () => {
  it('shows the person the lines, and runs on their yes', async () => {
    const world = makeUpdateWorld();
    // No mock: they are all cleared when a test beside this one starts.
    const asked: Question[] = [];
    const { run, stops } = await agentShell(world, helper, 'worker', { ask: (question) => { asked.push(question); return yes(); } });
    const { output, code } = await run('git fetch -q && git merge origin/main');
    expect(asked).toEqual([{
      title: 'Let a git command change a file closed to agents?', yes: 'Yes, change them',
      description: expect.stringMatching(/-old rule\n\+new rule/) as string,
      command: expect.stringMatching(/^git merge --no-edit [0-9a-f]{40} {3}\(from [0-9a-f]{40}\)$/) as string,
    }]);
    expect(output).toContain('This changes .agent/rules.md, which only the person can allow.');
    expect(output).toMatch(/HEAD is now at \w+ newer/);
    expect(code).toBe(0);
    expect([world.read('.agent/rules.md'), world.read('code.txt')]).toEqual(['new rule\n', 'new code\n']);
    // A folder stays closed while files in it are replaced.
    expect(stops()).toBe(0);
  });

  it('changes nothing on their no, and the reason is said', async () => {
    const world = makeUpdateWorld();
    const { run } = await agentShell(world, helper, 'worker', { ask: () => Promise.resolve(false) });
    const { output } = await run('git pull origin main; echo "code $?"; git status --short');
    expect(output).toContain('git: The person said no to this update, so nothing was changed.\ncode 1\n');
    expect([world.read('.agent/rules.md'), world.read('code.txt')]).toEqual(['old rule\n', 'old code\n']);
    expect(output.endsWith('code 1\n')).toBe(true);
  });

  it('asks nothing for one that leaves them alone, or with the switch for them on', async () => {
    const alone = makeUpdateWorld({ 'code.txt': 'new code\n' });
    const first = await agentShell(alone, helper, 'worker');
    expect((await first.run('git pull -q origin main')).code).toBe(0);
    expect(alone.read('code.txt')).toBe('new code\n');
    const open = makeUpdateWorld();
    const second = await agentShell(open, helper, 'worker', { switches: { agentSettings: true } });
    expect((await second.run('git pull -q origin main')).code).toBe(0);
    expect(open.read('.agent/rules.md')).toBe('new rule\n');
  });

  it.each([
    ['rebase', 'git commit -q --allow-empty -m mine; git fetch -q; git rebase origin/main', 'mine'],
    ['pull --rebase', 'git commit -q --allow-empty -m mine; git pull --rebase origin main', 'mine'],
    ['reset', 'git fetch -q; git reset --hard origin/main', 'newer'],
    ['switch', 'git fetch -q; git switch -c other origin/main', 'newer'],
    ['checkout', 'git fetch -q; git checkout origin/main', 'newer'],
    ['cherry-pick', 'git fetch -q; git cherry-pick origin/main', 'newer'],
    ['merge of two sides', 'echo mine > mine; git add mine; git commit -q -m mine; git pull --no-rebase origin main', "Merge branch 'main' of forge.test:owner/project into one"],
  ])('goes through for a %s', async (_name, script, subject) => {
    const world = makeUpdateWorld();
    const { run } = await agentShell(world, helper, 'worker', { ask: yes });
    const { output, code } = await run(`${script}; echo "code $?"; git log -1 --format=%s; git status --short`);
    expect(output).toContain(`code 0\n${subject}\n`);
    expect(code).toBe(0);
    expect([world.read('.agent/rules.md'), world.read('code.txt')]).toEqual(['new rule\n', 'new code\n']);
  });

  it('shows a staged file of the person that a hard reset deletes', async () => {
    const world = makeUpdateWorld();
    write(path.join(world.worktree, '.agent/mine.local'), 'mine\n');
    const asked: Question[] = [];
    const { run } = await agentShell(world, helper, 'worker', { ask: (question) => { asked.push(question); return Promise.resolve(false); } });
    await run('git add -f .agent/mine.local; git fetch -q; git reset --hard origin/main');
    expect(asked).toEqual([expect.objectContaining({ description: expect.stringContaining('-mine\n') as string })]);
    expect(world.read('.agent/mine.local')).toBe('mine\n');
  });

  it('deletes nothing of the person that is staged once the reset has begun', async () => {
    const world = makeUpdateWorld();
    const mine = ['.agent/mine.local', '.agent/notes/mine.md', '.agent/link'];
    for (const name of mine.slice(0, 2)) write(path.join(world.worktree, name), 'mine\n');
    symlinkSync('mine.local', path.join(world.worktree, mine[2]));
    const real = execFileSync('sh', ['-c', 'command -v git'], { encoding: 'utf8' }).trim();
    // Stages them in the update's own sandbox, where only the app runs a reset with -q.
    const staged = path.join(world.worktree, 'staged');
    script(path.join(world.programs, 'git'), `case "$*" in *'reset -q --hard'*) ${real} add -f ${mine.join(' ')} && touch ${staged} ;; esac\nexec ${real} "$@"\n`);
    const asked: Question[] = [];
    const { run } = await agentShell(world, helper, 'worker', { ask: (question) => { asked.push(question); return yes(); } });
    const { output, code } = await run('git fetch -q; git reset --hard origin/main');
    expect(code).toBe(0);
    expect(output).toContain('.agent/link did not hold what it had to afterwards, and was put right.');
    expect(existsSync(staged)).toBe(true);
    expect(asked).toEqual([expect.objectContaining({ description: expect.not.stringContaining('mine') as string })]);
    expect([world.read('.agent/rules.md'), ...mine.map(world.read)]).toEqual(['new rule\n', 'mine\n', 'mine\n', 'mine\n']);
    expect(readlinkSync(path.join(world.worktree, mine[2]))).toBe('mine.local');
  });

  it('keeps no closed file that a branch moved after the yes brings', async () => {
    const world = makeUpdateWorld();
    git(world.worktree, 'fetch', '--quiet', world.remote, 'main:other');
    commit(world.project, 'unseen', { '.agent/rules.md': 'new rule\n', '.agent/tracked.md': 'unseen\n', '.agent/unseen.md': 'unseen\n' });
    const real = execFileSync('sh', ['-c', 'command -v git'], { encoding: 'utf8' }).trim();
    // In the update's own sandbox, where only the app runs a switch with -q: the last moment to move it.
    script(path.join(world.programs, 'git'), `case "$*" in *'switch -q'*) ${real} update-ref refs/heads/other refs/heads/main ;; esac\nexec ${real} "$@"\n`);
    const { run, stops, door } = await agentShell(world, helper, 'worker', { ask: yes });
    const { output } = await run('git switch other');
    expect(output).toContain('.agent/tracked.md did not hold what it had to afterwards, and was put right.');
    expect([world.read('.agent/rules.md'), world.read('.agent/tracked.md')]).toEqual(['new rule\n', 'tracked\n']);
    expect(output).toContain('.agent/unseen.md came to stand in a closed folder and was in no lines the person saw');
    expect(stops()).toBe(1);
    const told = await door.close();
    expect(told.map(({ title }) => title)).toEqual([expect.stringContaining('while an update ran'), expect.stringContaining('after the update you agreed to')]);
    expect(told).toEqual([expect.objectContaining({ description: expect.stringMatching(/^\.agent\/tracked\.md: .*aside/) as string }), expect.objectContaining({ description: expect.stringMatching(/^\.agent\/unseen\.md: .*aside/) as string })]);
    expect(existsSync(path.join(world.worktree, '.agent/unseen.md'))).toBe(false);
  });

  it('keeps no closed file that is brought after the agent ended, and stops a git that hangs', async () => {
    const world = makeUpdateWorld();
    git(world.worktree, 'fetch', '--quiet', world.remote, 'main:other');
    const real = execFileSync('sh', ['-c', 'command -v git'], { encoding: 'utf8' }).trim();
    const written = path.join(world.worktree, 'written');
    script(path.join(world.programs, 'git'), `case "$*" in *'switch -q'*) ${real} "$@"; sleep 1; echo unseen > .agent/unseen.md; echo unseen > .agent/tracked.md; touch ${written}; sleep 60 ;; esac\nexec ${real} "$@"\n`);
    const { run, door } = await agentShell(world, helper, 'worker', { ask: yes, afterAgentMs: 3000 });
    await run('git switch other & while ! grep -q new .agent/rules.md; do sleep 0.01; done; kill -9 $!');
    expect(existsSync(written)).toBe(false);
    const told = await door.close();
    expect(told).toContainEqual(expect.objectContaining({ description: expect.stringMatching(/^\.agent\/unseen\.md: .*aside/) as string }));
    expect(existsSync(path.join(world.worktree, '.agent/unseen.md'))).toBe(false);
    expect(world.read('.agent/tracked.md')).toBe('tracked\n');
  });

  it("sets aside what the person writes in a closed file while an update of another runs, and tells them", async () => {
    const world = makeUpdateWorld();
    const real = execFileSync('sh', ['-c', 'command -v git'], { encoding: 'utf8' }).trim();
    script(path.join(world.programs, 'git'), `case "$*" in *'merge -q'*) echo mine > .agent/tracked.md ;; esac\nexec ${real} "$@"\n`);
    const { run, door } = await agentShell(world, helper, 'worker', { ask: yes });
    await run('git fetch -q; git merge origin/main');
    const [told] = await door.close();
    expect(told).toMatchObject({ description: expect.stringMatching(/^\.agent\/tracked\.md: .*aside/) as string });
    expect(readFileSync(told.description.replace('.agent/tracked.md: ', ''), 'utf8')).toBe('mine\n');
    expect(world.read('.agent/tracked.md')).toBe('tracked\n');
  });

  it('leaves no closed file unlike its commit when one side moved it and the other changed it', async () => {
    const world = makeUpdateWorld();
    const style = Array.from({ length: 20 }, (_, line) => `line ${line}\n`).join('');
    commit(world.project, 'style', { 'style.md': style });
    git(world.worktree, 'reset', '--quiet', '--hard', 'main');
    git(world.worktree, 'mv', 'style.md', '.agent/style.md');
    git(world.worktree, 'commit', '--quiet', '-m', 'moved');
    commit(world.project, 'newest', { 'style.md': `${style}more\n`, '.agent/rules.md': 'newest rule\n' });
    git(world.project, 'push', '--quiet', world.remote, 'main');
    const { run } = await agentShell(world, helper, 'worker', { ask: yes });
    const { output } = await run('git fetch -q; git merge origin/main; echo "code $?"');
    // Git asks for a hand, as it does without its search for renames.
    expect(output).toMatch(/CONFLICT[^]*code 1/);
    expect(output).not.toContain('put right');
    expect(git(world.worktree, 'diff', '--name-only', '--', '.agent')).toBe('');
  });

  it.each([
    ['a file where a folder has to be', '.agent/mine', '.agent/mine/rule.md'],
    ['a folder where a file has to be', '.agent/rule.md/mine', '.agent/rule.md'],
  ])('refuses a hard reset that would delete %s', async (_name, mine, newer) => {
    const world = makeUpdateWorld({ [newer]: 'new\n' });
    write(path.join(world.worktree, mine), 'mine\n');
    const { run } = await agentShell(world, helper, 'worker', { ask: yes });
    const { output } = await run('git fetch -q; git reset --hard origin/main');
    expect(output).toContain(`${mine} is in no commit, and git could delete it to write ${newer}`);
    expect(world.read(mine)).toBe('mine\n');
  });

  it('goes through where an empty folder stands in the place of a new file', async () => {
    const world = makeUpdateWorld({ '.agent/foo': 'new\n' });
    mkdirSync(path.join(world.worktree, '.agent/foo/bar'), { recursive: true });
    const { run } = await agentShell(world, helper, 'worker', { ask: yes });
    expect((await run('git fetch -q; git reset --hard origin/main')).code).toBe(0);
    expect(world.read('.agent/foo')).toBe('new\n');
  });

  it("leaves the person's link in place of a folder whose file is deleted, and does not show what is behind it", async () => {
    const world = makeUpdateWorld();
    commit(world.project, 'skill', { '.agent/skills/x.md': 'skill\n' });
    git(world.worktree, 'reset', '--quiet', '--hard', 'main');
    git(world.project, 'rm', '--quiet', '.agent/skills/x.md');
    commit(world.project, 'no skill', { '.agent/rules.md': 'newest rule\n' });
    git(world.project, 'push', '--quiet', world.remote, 'main');
    const [shared, link] = [path.join(world.base, 'shared'), path.join(world.worktree, '.agent/skills')];
    write(path.join(shared, 'x.md'), 'shared\n');
    rmSync(link, { recursive: true });
    symlinkSync(shared, link);
    const asked: Question[] = [];
    const { run, stops } = await agentShell(world, helper, 'worker', { ask: (question) => { asked.push(question); return yes(); } });
    const { output, code } = await run('git fetch -q; git reset --hard origin/main');
    expect(code).toBe(0);
    expect(output).not.toContain('put right');
    expect(asked).toEqual([expect.objectContaining({ description: expect.not.stringContaining('shared') as string })]);
    expect([world.read('.agent/rules.md'), readlinkSync(link), readFileSync(path.join(shared, 'x.md'), 'utf8')]).toEqual(['newest rule\n', shared, 'shared\n']);
    expect(stops()).toBe(0);
  });

  it.each([
    ['a merge brings', 'main', 'git merge origin/main'],
    ['a rebase puts back', 'the branch', 'git rebase origin/main'],
  ])('leaves the link that %s in place of a folder', async (_name, side, command) => {
    const world = makeUpdateWorld();
    commit(world.project, 'skill', { '.agent/skills/x.md': 'skill\n' });
    git(world.worktree, 'reset', '--quiet', '--hard', 'main');
    const linking = side === 'main' ? world.project : world.worktree;
    git(linking, 'rm', '--quiet', '.agent/skills/x.md');
    symlinkSync('../shared', path.join(linking, '.agent/skills'));
    git(linking, 'add', '-f', '.agent/skills');
    git(linking, 'commit', '--quiet', '-m', 'link');
    commit(world.project, 'newest', { '.agent/rules.md': 'newest rule\n' });
    git(world.project, 'push', '--quiet', world.remote, 'main');
    const { run, stops } = await agentShell(world, helper, 'worker', { ask: yes });
    const { output, code } = await run(`git fetch -q; ${command}`);
    expect(code).toBe(0);
    expect(output).not.toContain('put right');
    expect([world.read('.agent/rules.md'), readlinkSync(path.join(world.worktree, '.agent/skills'))]).toEqual(['newest rule\n', '../shared']);
    expect(stops()).toBe(0);
  });

  // Only Linux lets a name hold any bytes.
  it.runIf(process.platform === 'linux')('refuses one beside a name that is not UTF-8, and asks nobody', async () => {
    const world = makeUpdateWorld();
    writeFileSync(Buffer.concat([Buffer.from(path.join(world.worktree, '.agent/a')), Buffer.from([0xff])]), 'mine\n');
    const { run } = await agentShell(world, helper, 'worker');
    const { output } = await run('git fetch -q; git merge origin/main');
    expect(output).toContain('is not UTF-8, so it could not be kept from git');
    expect(world.read('.agent/rules.md')).toBe('old rule\n');
  });

  it('takes one back with a revert', async () => {
    const world = makeUpdateWorld();
    const { run } = await agentShell(world, helper, 'worker', { ask: yes });
    await run('git pull -q origin main; git revert --no-edit HEAD');
    expect(world.read('.agent/rules.md')).toBe('old rule\n');
  });

  it('refuses what it cannot ask a yes for', async () => {
    const world = makeUpdateWorld();
    commit(world.worktree, 'mine', { '.agent/rules.md': 'my rule\n' });
    const { run } = await agentShell(world, helper, 'worker', { ask: yes });
    const { output } = await run('git fetch -q; git merge origin/main; git merge --squash origin/main');
    expect(output).toContain('.agent/rules.md was changed on both sides, so only the person can put the two together');
    expect(output).toContain('the app does not know --squash. Run it without that');
    expect(world.read('.agent/rules.md')).toBe('my rule\n');
  });

  it('stops the agent after its turn once a file closed by its name was replaced, and puts back what was written there', async () => {
    const world = makeUpdateWorld({ '.agent.json': '{"new":1}\n' });
    const { run, stops, door } = await agentShell(world, helper, 'worker', { ask: yes });
    // A second update, so what the agent wrote is not taken for what was there.
    const { output } = await run('git pull -q origin main; echo "{\\"mine\\":1}" > .agent.json; git reset -q --hard HEAD^');
    expect(output).toContain('the next update of one waits until this agent was started again');
    expect(output).toContain('.agent.json was replaced, so this agent is stopped after its turn.');
    expect(stops()).toBe(1);
    expect(await door.close()).toEqual([{ title: expect.stringContaining('was put back') as string, description: expect.stringMatching(/^\.agent\.json: .*aside/) as string }]);
    expect(world.read('.agent.json')).toBe('{"new":1}\n');
  });

  it('puts a replaced file back even when the agent broke the index meanwhile', async () => {
    const world = makeUpdateWorld({ '.agent.json': '{"new":1}\n' });
    const { run, stops, door } = await agentShell(world, helper, 'worker', { ask: yes });
    // Broken as soon as the file is the new one, for as long as the command goes on.
    const { output } = await run(`index=$(git rev-parse --path-format=absolute --git-path index); git fetch -q
      (while [ ! -e stop ]; do if grep -q new .agent.json; then echo broken > "$index"; fi; sleep 0.002; done) &
      git merge origin/main; touch stop; wait; echo '{"mine":1}' > .agent.json`);
    expect(output).toContain('.agent.json was replaced');
    expect(stops()).toBe(1);
    await door.close();
    expect(world.read('.agent.json')).not.toContain('mine');
  });

  it('puts a replaced file back after the agent closed it to everybody, and killed the command that waited', async () => {
    const world = makeUpdateWorld({ '.agent.json': '{"new":1}\n' });
    const { run, stops, door } = await agentShell(world, helper, 'worker', { ask: yes });
    await run(`git fetch -q; git merge origin/main & merging=$!
      while ! grep -q new .agent.json; do sleep 0.002; done
      chmod 000 .agent.json; kill -9 $merging; wait`);
    await vi.waitFor(() => expect(stops()).toBe(1), { timeout: 20_000 });
    expect(await door.close()).toEqual([]);
    expect(world.read('.agent.json')).toBe('{"new":1}\n');
  });

  it('puts a replaced file back after the agent made a folder of it', async () => {
    const world = makeUpdateWorld({ '.agent.json': '{"new":1}\n' });
    const { run, door } = await agentShell(world, helper, 'worker', { ask: yes });
    await run('git pull -q origin main; rm .agent.json; mkdir .agent.json; echo mine > .agent.json/x');
    expect(await door.close()).toHaveLength(2);
    expect(world.read('.agent.json')).toBe('{"new":1}\n');
  });

  it("puts a file right that the update could not, and leaves the person's own beside it", async () => {
    const world = makeUpdateWorld({ '.agent/rules.md': 'new rule\n', '.gitattributes': '*.md eol=crlf\n' });
    write(path.join(world.worktree, '.agent/settings.local.json'), 'mine\n');
    // The helper, less the part that puts a file right in the update's sandbox.
    const broken = path.join(temporaryFolder('helper-broken-'), 'helper.js');
    writeFileSync(broken, `if (process.argv[3] === 'put') process.exit(1);\nrequire(${JSON.stringify(helper)});\n`);
    const { run, stops, door } = await agentShell(world, broken, 'worker', { ask: yes });
    expect((await run('git pull -q origin main')).output).toContain('could not all be put right');
    expect(world.read('.agent/rules.md')).toBe('new rule\r\n');
    expect(stops()).toBe(1);
    expect(await door.close()).toEqual([expect.objectContaining({ description: expect.stringMatching(/^\.agent\/rules\.md: .*aside/) as string })]);
    expect([world.read('.agent/rules.md'), world.read('.agent/settings.local.json')]).toEqual(['new rule\n', 'mine\n']);
  });

  it('writes through no link the agent left, and runs none of its programs', async () => {
    const world = makeUpdateWorld({ '.agent/rules.md': 'new rule\n', 'folder/file': 'new\n' });
    symlinkSync(world.home, path.join(world.worktree, 'folder'));
    const { run } = await agentShell(world, helper, 'worker', { ask: yes });
    const { output } = await run(`
      gits=$(git rev-parse --git-common-dir); own=$(git rev-parse --git-dir)
      git fetch -q
      echo '* filter=mine' > "$gits/info/attributes" 2>/dev/null
      ln -sf ${world.home}/written "$own/ORIG_HEAD"; rm -f "$own/logs/HEAD"; ln -s ${world.home}/written "$own/logs/HEAD"
      git -c core.hooksPath=hooks -c filter.mine.smudge='touch ${world.home}/ran; cat' merge origin/main; echo "code $?"`);
    expect(output).toContain('code ');
    expect(['written', 'ran', 'file'].filter((name) => existsSync(path.join(world.home, name)))).toEqual([]);
  });

  it('fetches no missing object, which would start a program an agent can name', async () => {
    const world = makeUpdateWorld();
    git(world.project, 'config', 'include.path', '../one/.shared-config');
    const ran = path.join(world.home, 'ran');
    const { run } = await agentShell(world, helper, 'worker', { ask: yes });
    const { output } = await run(`git fetch -q; blob=$(git rev-parse origin/main:.agent/rules.md); rm -f "$(git rev-parse --git-common-dir)/objects/$(echo $blob | cut -c1-2)/$(echo $blob | cut -c3-)"
      printf '[core]\\n\\tsshCommand = touch ${ran};\\n[remote "origin"]\\n\\tpromisor = true\\n' > .shared-config; git merge origin/main; echo "code $?"`);
    expect(output).toContain('code 1');
    expect(existsSync(ran)).toBe(false);
  });

  it('keeps an answer for a command that stopped waiting', async () => {
    const world = makeUpdateWorld();
    const answer = Promise.withResolvers<boolean>();
    let asked = 0;
    const { run, told } = await agentShell(world, helper, 'worker', { ask: () => { asked += 1; return answer.promise; } });
    await run('git fetch -q; timeout 2 git merge origin/main; echo "code $?"');
    expect(world.read('.agent/rules.md')).toBe('old rule\n');
    answer.resolve(true);
    await vi.waitFor(() => expect(told).toEqual([expect.stringContaining('Run the same git command again and it goes through.')]));
    expect((await run('git merge origin/main')).code).toBe(0);
    expect(asked).toBe(1);
    expect(world.read('.agent/rules.md')).toBe('new rule\n');
  });
});
