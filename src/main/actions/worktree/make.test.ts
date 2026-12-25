import { describe, expect, it } from 'vitest';
import { bind } from '../action';
import { join, resolve } from 'node:path';
import { worktreesRoot } from '../../ship/worktree-roots';
import type { LogDraft } from '../../../shared/app/log-entry';
import { FETCH_RETRY_PAUSE_MS, FETCH_TIMEOUT_MS, fetchFailure, frozenInstall, installFailure, setupCommand, worktreeMake } from './make';

// An error shaped like execFile's for a failed pnpm: the reason on stdout, the message only stderr's.
const PNPM_FAILURE = Object.assign(new Error('Command failed: pnpm install --frozen-lockfile\n(node) [DEP0169] DeprecationWarning'), {
  stdout: 'ERR_PNPM_OUTDATED_LOCKFILE  Cannot install with "frozen-lockfile"',
  stderr: '(node) [DEP0169] DeprecationWarning',
});

// `files` are the paths that exist, read with `/` since the lockfile lookup joins with the platform's
// separator and on Windows asks for `\code\api.worktrees\fix\.git`; an install of `failing` throws. Each install is noted with whether
// the queue was held while it ran. The first `fetchFailures` fetches fail with `fetchError`, a lost SSH
// key's by default; each fetch's time limit and each pause are noted. `setup` is the project's
// worktreeSetup, `head` what rev-parse says the new worktree is on, `listed` git's worktree list,
// `mergeError` the stderr a fast-forward fails with. `installedFor` notes each install's project path.
// `root` is the project's worktrees folder, beside it unless given; `exclude` the exclude file's text,
// none unless given, `prefix` the project's place in its repository (`--show-prefix`), and `written`
// each file written with its text; with `unwritable`, every write fails as a read-only `.git/info` does.
type MakerWorld = { setup?: string; head?: string; listed?: string; mergeError?: string; root?: string; exclude?: string; prefix?: string; unwritable?: boolean };
function maker(files: string[] = [], failing?: string, fetchFailures = 0, fetchError = 'Permission denied (publickey).', world: MakerWorld = {}) {
  let fetchesLeftToFail = fetchFailures;
  const ran: string[] = [];
  const queued: string[] = [];
  const installed: string[] = [];
  const installedFor: string[] = [];
  const logged: LogDraft[] = [];
  const fetchTimeouts: (number | undefined)[] = [];
  const paused: number[] = [];
  const written: [string, string][] = [];
  let queueHeld = false;
  const make = bind(worktreeMake, {
    exists: (path) => files.includes(path.replaceAll('\\', '/')),
    async install(program, programArguments, cwd, projectPath) {
      installedFor.push(projectPath);
      installed.push(`${[program, ...programArguments].join(' ')} in ${cwd}${queueHeld ? ', queue held' : ''}`);
      if (program === failing) throw PNPM_FAILURE;
    },
    log: (draft) => logged.push(draft),
    async git(typed, _cwd, options) {
      ran.push(typed.join(' '));
      const gitArguments = typed[0] === '-c' ? typed.slice(2) : typed;
      if (gitArguments[0] === 'fetch') fetchTimeouts.push(options?.timeout);
      if (gitArguments[0] === 'fetch' && fetchesLeftToFail-- > 0) throw Object.assign(new Error(`Command failed: git ${gitArguments.join(' ')}\n${fetchError}\n`), { stderr: `${fetchError}\n` });
      if (gitArguments[0] === 'merge' && world.mergeError !== undefined) throw Object.assign(new Error('Command failed: git merge'), { stderr: world.mergeError });
      if (gitArguments[0] === 'rev-parse' && gitArguments[1] === '--show-prefix') return `${world.prefix ?? ''}\n.git/info/exclude\n`;
      if (gitArguments[0] === 'rev-parse') return `${world.head ?? 'HEAD'}\n`;
      if (gitArguments[0] === 'worktree' && gitArguments[1] === 'list') return world.listed ?? '';
      return gitArguments[0] === 'for-each-ref' ? 'main\n' : '';
    },
    setup: () => world.setup ?? '',
    worktreesRoot: (projectPath) => world.root ?? worktreesRoot(projectPath),
    readText: () => world.exclude ?? null,
    writeText: (path, text) => {
      if (world.unwritable === true) throw Object.assign(new Error(`EACCES: permission denied, open '${path}'`), { code: 'EACCES' });
      written.push([path, text]);
    },
    platform: 'linux',
    baseBranch: async () => ({ remote: 'gitlab', branch: 'develop' }),
    newId: () => 'fresh-id',
    async pause(milliseconds) { paused.push(milliseconds); },
    async queue(projectPath, run) {
      queued.push(projectPath);
      queueHeld = true;
      try { return await run(); } finally { queueHeld = false; }
    },
  });
  return { make, ran, queued, installed, installedFor, logged, fetchTimeouts, paused, written };
}

describe('worktree.make', () => {
  // A project whose projects.yaml says `worktrees: .worktrees`: the worktree goes inside the checkout,
  // and the exclude gets its line before the add, once.
  it('makes a worktree in the project\'s own worktrees folder, excluded in the checkout first', async () => {
    const project = resolve('/code/api');
    const root = join(project, '.worktrees');
    const fresh = maker([], undefined, 0, undefined, { root });
    const made = await fresh.make.call({ kind: 'card', projectPath: project, title: 'Fix login', cardId: 'card-1', base: { remote: 'origin', branch: 'main' } });
    expect(made).toMatchObject({ worktreePath: join(root, 'fix-login') });
    expect(fresh.written).toEqual([[join(project, '.git', 'info', 'exclude'), '/.worktrees/\n']]);
    expect(fresh.ran.indexOf('rev-parse --show-prefix --git-path info/exclude')).toBeLessThan(fresh.ran.findIndex((line) => line.startsWith('worktree add')));
    const again = maker([], undefined, 0, undefined, { root, exclude: '# git ls-files --others\n/.worktrees/\n' });
    await again.make.call({ kind: 'card', projectPath: project, title: 'Fix login', cardId: 'card-1', base: { remote: 'origin', branch: 'main' } });
    expect(again.written).toEqual([]);
    // A project that is a folder of its repository: the exclude's lines start at the repository's top.
    const nested = maker([], undefined, 0, undefined, { root, prefix: 'packages/api/' });
    await nested.make.call({ kind: 'card', projectPath: project, title: 'Fix login', cardId: 'card-1', base: { remote: 'origin', branch: 'main' } });
    expect(nested.written).toEqual([[join(project, '.git', 'info', 'exclude'), '/packages/api/.worktrees/\n']]);
  });

  // An exclude that cannot be written must not stop every ship in the project: the worktree is made,
  // and the log says which line is missing.
  it('still makes the worktree when the exclude cannot be written, and warns', async () => {
    const project = resolve('/code/api');
    const root = join(project, '.worktrees');
    const { make, logged } = maker([], undefined, 0, undefined, { root, unwritable: true });
    const made = await make.call({ kind: 'card', projectPath: project, title: 'Fix login', cardId: 'card-1', base: { remote: 'origin', branch: 'main' } });
    expect(made).toMatchObject({ worktreePath: join(root, 'fix-login') });
    expect(logged).toEqual([expect.objectContaining({ level: 'warn', message: expect.stringContaining('/.worktrees/') })]);
  });

  it('writes no exclude for worktrees beside the project', async () => {
    const { make, ran, written } = maker();
    await make.call({ kind: 'card', projectPath: '/code/api', title: 'Fix login', cardId: 'card-1', base: { remote: 'origin', branch: 'main' } });
    expect(written).toEqual([]);
    expect(ran.filter((line) => line.startsWith('rev-parse --show-prefix'))).toEqual([]);
  });

  it('makes a card branch off the base the ship fetched, inside the queue the ship holds', async () => {
    const { make, ran, queued } = maker();
    const made = await make.call({ kind: 'card', projectPath: '/code/api', title: 'Fix login', cardId: 'card-1', base: { remote: 'origin', branch: 'main' } });
    expect(made).toMatchObject({ branch: expect.stringContaining('fix-login') });
    expect(queued).toEqual([]);
    expect(ran.filter((line) => line.startsWith('fetch'))).toEqual([]);
    expect(ran.at(-1)).toMatch(/^worktree add -b \S*fix-login\S* \S+ origin\/main$/);
  });

  // The base's own remote, which is not always origin (chosenRemote).
  it('takes the queue and fetches for a throwaway, which nothing else holds it for', async () => {
    const { make, ran, queued } = maker();
    await make.call({ kind: 'throwaway', projectPath: '/code/api', title: 'try a thing' });
    expect(queued).toEqual(['/code/api']);
    expect(ran[0]).toBe('fetch gitlab develop');
    expect(ran.at(-1)).toMatch(/^worktree add -b \S*try-a-thing\S* \S+ gitlab\/develop$/);
  });

  it('fetches a throwaway\'s base once more a pause after the first fetch fails, and says nothing', async () => {
    const { make, ran, logged, fetchTimeouts, paused } = maker([], undefined, 1);
    const made = await make.call({ kind: 'throwaway', projectPath: '/code/api', title: 'try a thing' });
    expect(ran.slice(0, 2)).toEqual(['fetch gitlab develop', 'fetch gitlab develop']);
    expect(fetchTimeouts).toEqual([FETCH_TIMEOUT_MS, FETCH_TIMEOUT_MS]);
    expect(paused).toEqual([FETCH_RETRY_PAUSE_MS]);
    expect(made).not.toHaveProperty('warning');
    expect(logged).toEqual([]);
  });

  it('cuts a throwaway from the last fetched base when both fetches fail, warning it may be stale', async () => {
    const { make, ran, logged } = maker([], undefined, 2);
    const made = await make.call({ kind: 'throwaway', projectPath: '/code/api', title: 'try a thing' });
    expect(ran.at(-1)).toMatch(/^worktree add -b \S*try-a-thing\S* \S+ gitlab\/develop$/);
    expect(made).toMatchObject({ warning: expect.stringMatching(/gitlab\/develop as last fetched and may be stale: Permission denied \(publickey\)\.$/) });
    expect(logged).toEqual([expect.objectContaining({ level: 'warn', kind: 'worktree', message: expect.stringContaining('may be stale') })]);
  });

  it('does not fetch a branch the remote does not have a second time', async () => {
    const { make, ran, paused } = maker([], undefined, 2, "fatal: couldn't find remote ref develop");
    const made = await make.call({ kind: 'throwaway', projectPath: '/code/api', title: 'try a thing' });
    expect(ran.filter((line) => line.startsWith('fetch'))).toEqual(['fetch gitlab develop']);
    expect(paused).toEqual([]);
    expect(made).toMatchObject({ warning: expect.stringMatching(/may be stale: fatal: couldn't find remote ref develop$/) });
  });

  it('makes a throwaway at --from after fetching the base\'s remote whole, on the branch git checked out', async () => {
    const { make, ran, queued } = maker([], undefined, 0, undefined, { head: 'fix-login', listed: 'worktree /code/api\n\nworktree /code/api.worktrees/try-a-thing\n' });
    const made = await make.call({ kind: 'throwaway', projectPath: '/code/api', title: 'try a thing', from: 'fix-login' });
    expect(queued).toEqual(['/code/api']);
    expect(ran).toContain('fetch gitlab');
    // The title's folder is taken by another worktree, so the id tells this one apart.
    const worktreePath = join(worktreesRoot('/code/api'), 'try-a-thing-fres');
    const add = `worktree add ${worktreePath} fix-login`;
    // A local fix-login an earlier --from left behind is brought up to the remote's.
    expect(ran.slice(ran.indexOf(add))).toEqual([add, 'rev-parse --abbrev-ref HEAD', 'merge --ff-only @{upstream}']);
    expect(made).toMatchObject({ branch: 'fix-login', worktreePath });
    expect(made).not.toHaveProperty('warning');
  });

  it('leaves a --from branch with no upstream as it is, and warns of one that has diverged', async () => {
    const lone = maker([], undefined, 0, undefined, { head: 'lone', mergeError: "fatal: no upstream configured for branch 'lone'\n" });
    expect(await lone.make.call({ kind: 'throwaway', projectPath: '/code/api', title: 'try a thing', from: 'lone' })).not.toHaveProperty('warning');
    expect(lone.logged).toEqual([]);
    const diverged = maker([], undefined, 0, undefined, { head: 'fix-login', mergeError: 'hint: Diverging branches\nfatal: Not possible to fast-forward, aborting.\n' });
    const made = await diverged.make.call({ kind: 'throwaway', projectPath: '/code/api', title: 'try a thing', from: 'fix-login' });
    expect(made).toMatchObject({ branch: 'fix-login', warning: 'fix-login could not be brought up to its remote, so the worktree is at the local branch as it stood: fatal: Not possible to fast-forward, aborting.' });
    expect(diverged.logged).toEqual([expect.objectContaining({ level: 'warn', message: expect.stringMatching(/^fix-login could not be brought up to its remote/) })]);
  });

  it('names a detached throwaway by the ref it stands at, and warns when the remote would not fetch', async () => {
    const { make } = maker([], undefined, 2, undefined, { head: 'HEAD' });
    const made = await make.call({ kind: 'throwaway', projectPath: '/code/api', title: 'try a thing', from: 'gitlab/mr-241' });
    expect(made).toMatchObject({ branch: 'gitlab/mr-241', warning: expect.stringMatching(/^fetching gitlab failed, so the worktree is cut from gitlab\/mr-241 as last fetched/) });
  });

  // No lockfile, so the frozen install would have run nothing: the setup runs anyway.
  it('runs the project\'s worktreeSetup by the shell in place of the frozen install, told the project', async () => {
    const worktreePath = '/code/api.worktrees/fix';
    const { make, installed, installedFor } = maker([], undefined, 0, undefined, { setup: 'pnpm install --offline' });
    await make.call({ kind: 'again', projectPath: '/code/api', worktreePath, branch: 'fix' });
    expect(installed).toEqual([`/bin/sh -c pnpm install --offline in ${worktreePath}`]);
    expect(installedFor).toEqual(['/code/api']);
    expect(setupCommand('npm ci', 'win32')).toEqual(['sh', '-c', 'npm ci']);
  });

  it('logs a failed worktreeSetup by its own line, and keeps the worktree', async () => {
    const worktreePath = '/code/api.worktrees/fix';
    const { make, logged } = maker([], '/bin/sh', 0, undefined, { setup: 'make deps' });
    expect(await make.call({ kind: 'again', projectPath: '/code/api', worktreePath, branch: 'fix' })).toMatchObject({ worktreePath });
    expect(logged).toEqual([expect.objectContaining({ level: 'warn', message: expect.stringMatching(/^make deps failed in \S+fix: ERR_PNPM_OUTDATED_LOCKFILE/) })]);
  });

  it('reads a failed fetch as one line: the time limit, the fatal line, or the error\'s first line', () => {
    expect(fetchFailure(Object.assign(new Error('Command failed: git fetch gitlab develop\n'), { killed: true, stderr: '' }))).toBe('stopped after 60 seconds');
    const refused = 'git@host: Permission denied (publickey).\nfatal: Could not read from remote repository.\n\nPlease make sure you have the correct access rights\n';
    expect(fetchFailure(Object.assign(new Error('Command failed'), { stderr: refused }))).toBe('git@host: Permission denied (publickey).');
    expect(fetchFailure(Object.assign(new Error('Command failed: git fetch\nwarning: odd'), { stderr: '' }))).toBe('Command failed: git fetch');
  });

  it('checks a reviewed card branch out again at its own path, with no new branch', async () => {
    const { make, ran, queued } = maker();
    await make.call({ kind: 'again', projectPath: '/code/api', worktreePath: '/code/api.worktrees/fix', branch: 'fix' });
    expect(ran).toEqual(['worktree add /code/api.worktrees/fix fix']);
    expect(queued).toEqual([]);
  });

  it('installs the packages from the lockfile once the worktree is added, for every kind', async () => {
    const worktreePath = '/code/api.worktrees/fix';
    const { make, installed, logged } = maker([`${worktreePath}/pnpm-lock.yaml`, `${worktreePath}/.git`]);
    await make.call({ kind: 'again', projectPath: '/code/api', worktreePath, branch: 'fix' });
    expect(installed).toEqual([`pnpm install --frozen-lockfile in ${worktreePath}`]);
    expect(logged).toEqual([]);
  });

  it('installs in a new branch\'s worktree, the throwaway\'s inside the queue it takes', async () => {
    const lockfiles = ['fix-login', 'try-a-thing'].flatMap((name) => [`/code/api.worktrees/${name}/pnpm-lock.yaml`, `/code/api.worktrees/${name}/.git`]);
    const { make, installed } = maker(lockfiles);
    await make.call({ kind: 'card', projectPath: '/code/api', title: 'Fix login', cardId: 'card-1', base: { remote: 'origin', branch: 'main' } });
    await make.call({ kind: 'throwaway', projectPath: '/code/api', title: 'try a thing' });
    expect(installed).toEqual([
      expect.stringMatching(/^pnpm install --frozen-lockfile in \S*fix-login\S*$/),
      expect.stringMatching(/^pnpm install --frozen-lockfile in \S*try-a-thing\S*, queue held$/),
    ]);
  });

  it('logs a failed install with the reason pnpm gave, and keeps the worktree it made', async () => {
    const worktreePath = '/code/api.worktrees/fix';
    const { make, ran, logged } = maker([`${worktreePath}/pnpm-lock.yaml`, `${worktreePath}/.git`], 'pnpm');
    expect(await make.call({ kind: 'again', projectPath: '/code/api', worktreePath, branch: 'fix' })).toMatchObject({ worktreePath });
    expect(logged).toEqual([expect.objectContaining({ level: 'warn', kind: 'worktree', project: '/code/api', message: expect.stringContaining('ERR_PNPM_OUTDATED_LOCKFILE') })]);
    expect(ran.filter((line) => line.startsWith('worktree remove'))).toEqual([]);
  });

  it('reads an install failure from both streams, or from the error when it has none', () => {
    expect(installFailure(PNPM_FAILURE)).toMatch(/^ERR_PNPM_OUTDATED_LOCKFILE.*\n\(node\) \[DEP0169\]/);
    const npmHelp = Array.from({ length: 90 }, (_, index) => `npm error   --option-${index}`).join('\n');
    const npmFailure = Object.assign(new Error('Command failed: npm ci'), {
      stdout: '',
      stderr: `npm warn old lockfile\nnpm error code EUSAGE\nnpm error \`npm ci\` can only install packages when your package.json and package-lock.json are in sync\nnpm error Missing: is-number@7.0.0 from lock file\n${npmHelp}\nnpm error Run "npm help ci" for more info`,
    });
    expect(installFailure(npmFailure)).toMatch(/^npm error code EUSAGE\n.*in sync\nnpm error Missing: is-number/);
    expect(installFailure(Object.assign(new Error('spawn pnpm ENOENT'), { code: 'ENOENT' }))).toContain('spawn pnpm ENOENT');
  });

  // yarn berry names no error in a line the pattern reads: its reason is only near the bottom.
  it('keeps the last ten lines of an install that names no error', () => {
    const progress = Array.from({ length: 12 }, (_, index) => `➤ YN0000: step ${index}`).join('\n');
    const yarnFailure = Object.assign(new Error('Command failed: yarn install --frozen-lockfile'), {
      stdout: `${progress}\n➤ YN0028: The lockfile would have been modified by this install, which is explicitly forbidden.\n➤ YN0000: · Failed with errors`,
      stderr: '',
    });
    const reason = installFailure(yarnFailure);
    expect(reason).toContain('YN0028');
    expect(reason).not.toContain('step 0\n');
    expect(reason.split('\n')).toHaveLength(10);
  });

  // A slow cold install stopped at the limit prints only warnings; they are not why it stopped.
  it('says an install was stopped at the time limit', () => {
    const killed = Object.assign(new Error('Command failed: npm ci'), { killed: true, signal: 'SIGTERM', stdout: '', stderr: 'npm warn deprecated inflight@1.0.6' });
    expect(installFailure(killed)).toBe('stopped after 5 minutes: npm warn deprecated inflight@1.0.6');
    expect(installFailure(Object.assign(new Error('Command failed: npm ci'), { killed: true, stdout: '', stderr: '' }))).toBe('stopped after 5 minutes');
  });

  it('installs nothing in a worktree with no lockfile', async () => {
    const { make, installed } = maker();
    await make.call({ kind: 'card', projectPath: '/code/api', title: 'Fix login', cardId: 'card-1', base: { remote: 'origin', branch: 'main' } });
    expect(installed).toEqual([]);
  });

  it('picks the frozen install by the lockfile', () => {
    const lockfile = (name: string) => (path: string) => [`/w/${name}`, '/w/.git'].includes(path.replaceAll('\\', '/'));
    expect(frozenInstall('/w', lockfile('package-lock.json'))).toEqual(['npm', 'ci']);
    expect(frozenInstall('/w', lockfile('yarn.lock'))).toEqual(['yarn', 'install', '--frozen-lockfile']);
    expect(frozenInstall('/w', lockfile('bun.lock'))).toEqual(['bun', 'install', '--frozen-lockfile']);
  });

  it('refuses a make it cannot read', async () => {
    const { make, ran } = maker();
    expect(await make.call({ kind: 'card', projectPath: '/code/api', title: 'no id' })).toHaveProperty('refused');
    expect(await make.call({ kind: 'throwaway', projectPath: '/code/api', title: 'try', from: '' })).toHaveProperty('refused');
    expect(ran).toEqual([]);
  });

  // An install the app ran there would run what an agent in the sandbox wrote, with the person's rights.
  it('installs nothing in a worktree whose worker sets it up, and answers the command', async () => {
    const make = (world: MakerWorld, files: string[]) => {
      const worktree = maker(files, undefined, 0, '', world);
      return { ...worktree, made: worktree.make.call({ kind: 'throwaway', projectPath: '/code/api', title: 'Fix', leavesSetUp: true }) };
    };
    const set = make({ setup: 'make deps' }, []);
    expect(await set.made).toMatchObject({ toSetUp: "export DASHBOARD_PROJECT_PATH='/code/api'; make deps" });
    const bare = make({}, []);
    expect(await bare.made).toMatchObject({ toSetUp: undefined });
    expect([...set.installed, ...bare.installed]).toEqual([]);
    expect(set.ran.find((words) => words.includes('worktree add'))).toMatch(/^-c core\.hooksPath=\/dev\/null /);
  });
});
