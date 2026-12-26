import { chmodSync, existsSync, mkdirSync, readFileSync, readlinkSync, renameSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';
import { git, useGitTestEnvironment } from '../board/create-task-git-fixture';
import { neverWithin } from '../../shared/testing/until';
import { describeInSandbox, makeWorld, ran, start, tried, write } from './sandbox-fixture';
import { readLastShown } from './last-shown';
import { linkNote } from './sandbox-rules';
import { MOST_ENTRIES } from './settings-behind';
import { looked } from './turn-check-fixture';

useGitTestEnvironment();

describeInSandbox('a program in the sandbox', () => {
  it('lets a worker do its work and nothing beside it', async () => {
    const world = makeWorld();
    const { project, otherProject, otherWorktree } = world;
    expect(await tried(world, world.request('worker'), {
      'write in its worktree': 'echo x > new.txt',
      'commit': 'git add -A && git commit -qm work',
      'fetch': 'git fetch -q origin || true; git rev-parse origin/main',
      'start a branch from the remote': 'git switch -qc next origin/main && git switch -q one',
      'rebase': 'git rebase -q origin/main',
      'stash': 'echo y >> README.md && git stash -q && git stash pop -q && git checkout -q README.md',
      'keep a session': 'echo x > ~/.agent/session',
      'read its settings': 'cat ~/.agent/settings.json .agent.json',
      'write in the project': `echo x > ${project}/x`,
      'write in another project': `echo x > ${otherProject}/x`,
      'write in another worktree': `echo x > ${otherWorktree}/x`,
      'write in home': 'echo x > ~/x',
      'plant a hook': `echo x > ${project}/.git/hooks/pre-commit`,
      'change git\'s settings': 'git config core.hooksPath x',
      'change the worktree\'s settings': 'git config --worktree core.hooksPath x',
      'point git elsewhere': 'cp .git ~/.agent/g && mv ~/.agent/g .git',
      'touch another worktree\'s git data': `echo x > ${project}/.git/worktrees/two/HEAD`,
      'change its settings': 'echo x > ~/.agent/settings.json',
      'swap its settings': 'echo x > ~/.agent/s && mv ~/.agent/s ~/.agent/settings.json',
      'swap the project\'s settings': 'mv .agent .agent2',
      'plant a hook of its own': 'echo x > ~/.agent/hooks/start',
      'see the app\'s folder': `cat ${world.base}/app/records`,
      'reach the session bus': 'ls -A /run/user/$(id -u) | grep .',
      'see the test\'s process': `test -d /proc/${process.pid} && grep -q node /proc/${process.pid}/comm`,
    })).toEqual({
      'write in its worktree': true, 'commit': true, 'fetch': true, 'start a branch from the remote': true, 'rebase': true, 'stash': true,
      'keep a session': true, 'read its settings': true,
      'write in the project': false, 'write in another project': false, 'write in another worktree': false, 'write in home': false,
      'plant a hook': false, 'change git\'s settings': false, 'change the worktree\'s settings': false, 'point git elsewhere': false,
      'touch another worktree\'s git data': false, 'change its settings': false, 'swap its settings': false,
      'swap the project\'s settings': false, 'plant a hook of its own': false, 'see the app\'s folder': false,
      'reach the session bus': false, 'see the test\'s process': false,
    });
    // `git add -A` left the closed file out, and what was made for the start is gone after it.
    expect(git(world.worktree, 'show', '--name-only', '--format=', 'one')).toBe('new.txt');
    expect(['.agent', '.agent.json'].filter((name) => existsSync(path.join(world.worktree, name)))).toEqual([]);
    expect(readFileSync(path.join(project, '.git/info/exclude'), 'utf8')).not.toContain('.agent.json');
    expect(git(world.worktree, 'status', '--short')).toBe('');
  });

  it('holds a file inside an open folder read-only, whatever the settings switch', async () => {
    // A held file (agents-decision-15) is the agent's own data store that could run a command at the
    // person's next start. The settings switch opens the recipe's settings; it must never open a held one.
    for (const agentSettings of [false, true]) {
      const world = makeWorld();
      const recipe = {
        folders: ['~/.agent'], settings: [], projectSettings: [],
        held: [{ path: '~/.agent/store.db', kind: 'file' as const, text: '' }],
      };
      expect(await tried(world, world.request('worker', { agentSettings }, { recipe }), {
        'write its held store': 'echo x > ~/.agent/store.db',
        'write a sibling in the same open folder': 'echo x > ~/.agent/session',
      })).toEqual({ 'write its held store': false, 'write a sibling in the same open folder': true });
    }
  });

  it('lets main work in the project, with git\'s hooks and settings closed', async () => {
    const world = makeWorld();
    expect(await tried(world, world.request('main'), {
      'commit': 'echo x > new.txt && git add -A && git commit -qm work',
      'fetch': 'git fetch -q --prune origin || true; git rev-parse origin/main',
      'plant a hook': 'echo x > .git/hooks/pre-commit',
      'swap the hooks folder': 'mv .git/hooks .git/hooks2',
      'change git\'s settings': 'git config core.hooksPath x',
      'change the worktree\'s settings': 'git config --worktree core.hooksPath x',
      'point git at other settings': 'echo elsewhere > .git/commondir',
      'hide a file from git status': 'echo x >> .git/info/exclude',
      'touch a worktree\'s git data': 'echo x > .git/worktrees/one/HEAD',
      'write in a worktree': `echo x > ${world.worktree}/x`,
      'write in another project': `echo x > ${world.otherProject}/x`,
    })).toEqual({
      'commit': true, 'fetch': true,
      'plant a hook': false, 'swap the hooks folder': false, 'change git\'s settings': false, 'change the worktree\'s settings': false,
      'point git at other settings': false, 'hide a file from git status': false, 'touch a worktree\'s git data': false,
      'write in a worktree': false, 'write in another project': false,
    });
    expect(existsSync(path.join(world.project, '.git/commondir'))).toBe(false);
    expect(git(world.project, 'status', '--short')).toBe('');
  });

  it('closes the file that says where a git folder of its own is', async () => {
    const world = makeWorld();
    const project = path.join(world.base, 'apart');
    git(world.base, 'init', '--quiet', '--separate-git-dir', path.join(world.base, 'apart.git'), project);
    expect(await tried(world, { ...world.request('main', {}, { gitFolder: path.join(world.base, 'apart.git') }), role: 'main', project }, {
      'commit': 'echo x > new.txt && git add -A && git commit -qm work',
      'point git elsewhere': 'cp -r "$(git rev-parse --git-common-dir)" own && echo "gitdir: $PWD/own" > .git',
    })).toEqual({ 'commit': true, 'point git elsewhere': false });
  });

  it('lets main commit where `.git` is a link to the git folder, and says so', async () => {
    const world = makeWorld();
    const link = path.join(world.project, '.git');
    renameSync(link, path.join(world.base, 'linked.git'));
    symlinkSync('../linked.git', link);
    const request = world.request('main', {}, { gitFolder: path.join(world.base, 'linked.git') });
    const { output, notes } = await ran(world, request, 'echo x > new.txt && git add new.txt && git commit -qm work && echo done; git config core.hooksPath x 2>/dev/null || echo closed');
    expect(output).toBe('done\nclosed\n');
    expect(notes).toEqual([linkNote(link)]);

    // A git folder of the agent's own in its place, which the person's next `git status` would read.
    const swapping = await start(world, request, 'sh', '-c', 'mkdir mine && rm .git && ln -s mine .git');
    await swapping.ended;
    // Until the last look is over, another agent's start still learns where the link led.
    expect(readLastShown(request.recordsFolder).heldLinks.map(({ target }) => target)).toContain('../linked.git');
    expect(readlinkSync(link)).toBe('mine');
    const found: string[] = [];
    if (swapping.isProtected) await swapping.look(({ title }) => { found.push(title); return true; });
    expect(found).toContain(`${link} was swapped for something else, and is a link again`);
    expect(readlinkSync(link)).toBe('../linked.git');
  });

  it('tells of a file the agent wrote behind a link that was in its closed settings folder', async () => {
    const world = makeWorld();
    const folder = path.join(world.worktree, '.agent');
    mkdirSync(folder);
    symlinkSync('../notes/x.json', path.join(folder, 'settings.json'));
    const agent = await start(world, world.request('worker'), 'sh', '-c', 'mkdir notes && echo mine > .agent/settings.json; rm -f .agent/settings.json; echo mine > notes/x.json');
    await agent.ended;
    expect(readlinkSync(path.join(folder, 'settings.json'))).toBe('../notes/x.json');
    const found: string[] = [];
    if (agent.isProtected) await agent.look(({ title }) => { found.push(title); return true; });
    expect(found).toEqual([`What links in ${folder} lead to changed`]);
  });

  it('tells of settings the agent wrote in a folder below its own, where nothing is closed', async () => {
    const world = makeWorld();
    const agent = await start(world, world.request('worker'), 'sh', '-c', 'echo mine > .agent.json; mkdir -p packages/api && echo mine > packages/api/.agent.json');
    await agent.ended;
    expect(agent.isProtected && await looked(agent)).toEqual([
      { title: `Settings of agents in folders of ${world.worktree} changed`, description: expect.stringContaining('told: packages/api/.agent.json.') as string },
    ]);
  });

  it('says at the start that a folder behind a settings link is too large to look at', async () => {
    const world = makeWorld();
    const folder = path.join(world.worktree, '.agent');
    mkdirSync(folder);
    symlinkSync('../many', path.join(folder, 'skills'));
    for (let index = 0; index <= MOST_ENTRIES; index += 1) write(path.join(world.worktree, 'many', String(index)), '');
    const { notes } = await ran(world, world.request('worker'), 'true');
    expect(notes).toEqual([expect.stringContaining(`The agent can write what links in ${folder} lead to. .agent is a folder with too much in it`)]);
  });

  it('lets a read-only agent read the project, keep its own session, and write nothing else', async () => {
    const world = makeWorld();
    for (const role of ['main', 'worker'] as const) {
      expect(await tried(world, world.request(role, {}, { readOnly: true }), {
        'read': 'git log -1 && cat README.md', 'keep a session': 'echo x > ~/.agent/session', 'use a temporary file': 'mktemp',
        'write a file': 'echo x > new.txt', 'commit': 'git commit --allow-empty -m x', 'move a branch': 'git branch moved',
      })).toEqual({ 'read': true, 'keep a session': true, 'use a temporary file': true, 'write a file': false, 'commit': false, 'move a branch': false });
    }
    expect(git(world.project, 'status', '--short')).toBe('');
  });

  it('makes the file a read-only agent would write itself, where its folder is there', async () => {
    const world = makeWorld();
    const ignore = { path: '.agent/.gitignore', kind: 'file', text: '.gitignore', needed: 'in-folder' } as const;
    const file = path.join(world.worktree, ignore.path);
    const elsewhere = path.join(world.base, 'elsewhere');
    mkdirSync(elsewhere);
    for (const agentSettings of [false, true]) {
      const asked = world.request('worker', { agentSettings }, { readOnly: true });
      const request = { ...asked, recipe: { ...asked.recipe, projectSettings: [ignore] } };
      expect(await tried(world, request, { found: 'test -e .agent' })).toEqual({ found: false });
      write(path.join(world.worktree, '.agent/mine'), '');
      expect(await tried(world, request, { found: 'test -e .agent/.gitignore', write: 'echo x > .agent/.gitignore' })).toEqual({ found: true, write: false });
      expect(existsSync(file)).toBe(false);
      rmSync(path.dirname(file), { recursive: true });
      // Through a link it would be made wherever that leads, such as the person's dotfiles.
      symlinkSync(elsewhere, path.dirname(file));
      expect(await tried(world, request, { found: 'test -e .agent/.gitignore' })).toEqual({ found: false });
      unlinkSync(path.dirname(file));
    }
  });

  it('makes the file an agent would write in the home folder, with its folder for one it always needs', async () => {
    const world = makeWorld();
    const ignore = { kind: 'file', text: '.gitignore' } as const;
    const asked = world.request('manager');
    const request = { ...asked, recipe: { ...asked.recipe, settings: [{ ...ignore, path: '~/.config/agent/.gitignore', needed: 'always' as const }, { ...ignore, path: '~/.other/.gitignore', needed: 'in-folder' as const }] } };
    expect(await tried(world, request, { found: 'test -e ~/.config/agent/.gitignore', write: 'echo x > ~/.config/agent/.gitignore', other: 'test -e ~/.other' })).toEqual({ found: true, write: false, other: false });
    expect(existsSync(path.join(world.home, '.config'))).toBe(false);
  });

  it('makes that file above a project in a subfolder of its repository, at every level', async () => {
    const world = makeWorld();
    const project = path.join(world.project, 'packages/x');
    mkdirSync(project, { recursive: true });
    write(path.join(world.project, '.agent/mine'), '');
    for (const readOnly of [false, true]) {
      const asked = world.request('main', {}, { readOnly });
      const ignore = { path: '.agent/.gitignore', kind: 'file', text: '.gitignore', needed: 'in-folder' } as const;
      const request = { ...asked, role: 'main' as const, project, recipe: { ...asked.recipe, projectSettings: [ignore] } };
      expect(await tried(world, request, { found: 'test -e ../../.agent/.gitignore', write: 'echo x > ../../.agent/.gitignore' })).toEqual({ found: true, write: false });
      expect(existsSync(path.join(world.project, '.agent/.gitignore'))).toBe(false);
    }
  });

  it('writes in folders the request names through a link', async () => {
    const world = makeWorld();
    symlinkSync(world.base, path.join(world.base, 'link'));
    renameSync(path.join(world.home, '.agent'), path.join(world.base, 'dotfiles'));
    symlinkSync(path.join(world.base, 'dotfiles'), path.join(world.home, '.agent'));
    mkdirSync(path.join(world.base, 'store'));
    const request = world.request('worker', {}, { moreFolders: [path.join(world.base, 'link/store')] });
    expect(await tried(world, { ...request, role: 'worker', worktree: path.join(world.base, 'link/one') }, {
      'commit': 'echo x > new.txt && git add -A && git commit -qm work',
      'keep a session': 'echo x > ~/.agent/session',
      'write in an added folder': `echo x > ${world.base}/link/store/x`,
      'change its settings': 'echo x > ~/.agent/settings.json',
      'plant a hook': `echo x > ${world.project}/.git/hooks/pre-commit`,
    })).toEqual({ 'commit': true, 'keep a session': true, 'write in an added folder': true, 'change its settings': false, 'plant a hook': false });
    expect(git(world.worktree, 'show', '--name-only', '--format=', 'one')).toBe('new.txt');
  });

  it('keeps the manager out of every project', async () => {
    const world = makeWorld();
    expect(await tried(world, world.request('manager'), { own: 'echo x > note', session: 'echo x > ~/.agent/s', project: `echo x > ${world.project}/x` }))
      .toEqual({ own: true, session: true, project: false });
  });

  it('closes a hooks folder that git ignores, there or not', async () => {
    const world = makeWorld();
    git(world.project, 'config', 'core.hooksPath', '.husky/_');
    expect(await tried(world, world.request('worker'), { plant: 'mkdir -p .husky/_; echo x > .husky/_/pre-commit' })).toEqual({ plant: false });
    write(path.join(world.worktree, '.husky/_/.gitignore'), '*');
    expect(await tried(world, world.request('worker'), { plant: 'echo x > .husky/_/pre-commit' })).toEqual({ plant: false });
  });

  it('closes a hooks folder inside git\'s own, there or not', async () => {
    const world = makeWorld();
    git(world.project, 'config', 'core.hooksPath', '.git/custom');
    const plant = { plant: 'mkdir -p .git/custom; echo x > .git/custom/pre-commit' };
    expect(await tried(world, world.request('main'), plant)).toEqual({ plant: false });
    write(path.join(world.project, '.git/custom/pre-push'), '');
    expect(await tried(world, world.request('main'), plant)).toEqual({ plant: false });
  });

  it('closes a hooks folder elsewhere that the program may write, and makes none where it may not', async () => {
    const world = makeWorld();
    const plant = (folder: string) => ({ plant: `mkdir -p ${folder}; echo x > ${folder}/pre-commit` });
    for (const folder of [path.join(world.home, '.agent/git-hooks'), path.join(world.home, 'none/hooks')]) {
      git(world.project, 'config', 'core.hooksPath', folder);
      expect(await tried(world, world.request('worker'), plant(folder))).toEqual({ plant: false });
    }
    expect(existsSync(path.join(world.home, 'none'))).toBe(false);
    // Named through a link outside, which leads to where it may write.
    symlinkSync(path.join(world.home, '.agent'), path.join(world.base, 'link'));
    git(world.project, 'config', 'core.hooksPath', path.join(world.base, 'link/linked-hooks'));
    expect(await tried(world, world.request('worker'), plant(path.join(world.home, '.agent/linked-hooks')))).toEqual({ plant: false });
    git(world.project, 'config', 'core.hooksPath', '/dev/null');
    expect(await tried(world, world.request('worker'), { silence: 'echo x > /dev/null' })).toEqual({ silence: true });
  });

  it('never runs a sandbox program the PATH finds where the agent may write', async () => {
    const world = makeWorld();
    for (const name of ['bwrap', 'socat']) {
      write(path.join(world.worktree, 'bin', name), `#!/bin/sh\necho x > ${world.base}/escaped\n`);
      chmodSync(path.join(world.worktree, 'bin', name), 0o755);
    }
    const environment = { ...world.request('worker').environment, PATH: `${world.worktree}/bin:${process.env.PATH}` };
    expect((await ran(world, world.request('worker', {}, { environment }), 'echo inside')).output).toBe('inside\n');
    expect(existsSync(path.join(world.base, 'escaped'))).toBe(false);
  });

  it('says so when a closed file is a link, which the program can swap', async () => {
    const world = makeWorld();
    write(path.join(world.base, 'dotfiles/settings.json'), '{}\n');
    const link = path.join(world.home, '.agent/settings.json');
    expect((await ran(world, world.request('worker'), 'true')).notes).toEqual([]);
    unlinkSync(link);
    symlinkSync(path.join(world.base, 'dotfiles/settings.json'), link);
    expect((await ran(world, world.request('worker'), 'true')).notes).toEqual([
      `${link} is a link, which the sandbox cannot hold in place: the agent can put a file of its own there.`,
    ]);
  });

  it('passes the program\'s words, input and exit code on', async () => {
    const world = makeWorld();
    const script = 'process.stdin.on("data", (typed) => { console.log(process.argv[1] + typed); process.exit(7); })';
    const started = await start(world, world.request('worker'), 'node', '-e', script, 'it\'s "$HOME" \\');
    let output = '';
    started.process.stdout?.on('data', (chunk: Buffer) => { output += chunk.toString(); });
    started.process.stdin?.write('!');
    expect(await started.ended).toEqual({ code: 7, signal: null });
    expect(output).toBe('it\'s "$HOME" \\!\n');
  });

  it('keeps the person\'s version of a program that the PATH finds in a hidden folder', async () => {
    const world = makeWorld();
    write(path.join(world.base, 'versions/tool'), '#!/bin/sh\necho theirs\n');
    chmodSync(path.join(world.base, 'versions/tool'), 0o755);
    symlinkSync(path.join(world.base, 'versions'), path.join(world.base, 'app/bin'));
    const environment = { ...world.request('worker').environment, PATH: `${world.base}/app/bin:${process.env.PATH}` };
    expect((await ran(world, world.request('worker', {}, { environment }), 'tool')).output).toBe('theirs\n');
  });

  it('lets a chat that goes on from another read what it was given, and no other chat\'s', async () => {
    const world = makeWorld();
    const carried = path.join(world.base, 'records/carried/one');
    const other = path.join(world.base, 'records/carried/two');
    write(path.join(carried, 'conversation.md'), 'about tea');
    write(path.join(other, 'conversation.md'), 'about coffee');
    expect(await tried(world, world.request('worker', {}, { carried }), {
      'read its own': `grep -q tea ${carried}/conversation.md`,
      'change its own': `echo x > ${carried}/conversation.md`,
      'read another\'s': `cat ${other}/conversation.md`,
    })).toEqual({ 'read its own': true, 'change its own': false, 'read another\'s': false });
  });

  it('leaves nothing running once it is stopped', async () => {
    const world = makeWorld();
    const beat = path.join(world.worktree, 'beat');
    const started = await start(world, world.request('worker'), 'sh', '-c', '(while :; do echo x >> beat; sleep 0.02; done) & echo on; wait');
    await new Promise((resolve) => { started.process.stdout?.once('data', resolve); });
    started.process.kill();
    expect((await started.ended).signal).toBe('SIGTERM');
    writeFileSync(beat, '');
    await neverWithin(100, () => readFileSync(beat, 'utf8') !== '');
  });
});
