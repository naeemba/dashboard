import { failureText } from '../../../shared/errors/failure';
import { baseName } from '../../../shared/app/base-name';
import { parseEveryWorktree } from '../../../shared/ship/git-worktrees';
import type { LogDraft } from '../../../shared/app/log-entry';
import { posixQuoted } from '../../../shared/panes/shell';
import { isRecord } from '../../../shared/app/is-record';
import { action } from '../action';
import { join, resolve } from 'node:path';
import { branchNameFor } from '../../ship/ship';
import { excludeLine, excludeWith } from '../../ship/worktree-roots';
import { nearestLockfile } from '../../workflow/package-manager-guard';
import { isFilledText } from '../input';
import { posixShell } from '../../jobs/job-command';
import { fastForwardWords } from '../../command/fast-forward-checkout';
import type { BaseBranch } from '../../app/base-branch';
import { NO_HOOKS, type GitOptions } from '../../app/git';

// Every worktree the app makes, in the project's worktrees folder (beside it, or where its projects.yaml
// `worktrees` says), made only here, so a ship, a dispatched task and a review cannot come to put their
// work in different places. A folder inside the checkout gets its line in `.git/info/exclude` before the
// first add (excludeLine), so the checkout's `git status` does not name it and stop the next ship. Three kinds:
//
// - card: a ship's. A new branch off <remote>/<base>, named after the card's title with its id to break a
//   tie. The ship has fetched and holds the project's git queue already.
// - throwaway: `pane run --worktree`'s, named after its prompt with a fresh id. With `from` (--from)
//   it is no new branch but `git worktree add <folder> <from>`, after a fetch of the base's remote:
//   git works on a branch of that name, local or made to track the one remote that has it, and stands
//   detached at anything else (a commit, a tag, origin/x). Not recorded with the
//   cards' worktrees, since there is no card to show it on; the manager's list finds it through git, and
//   it goes with its pane unless it holds work (throwaway.ts). Nothing holds the queue for it, so it
//   takes the queue and fetches itself, a second later once more if the first fails (an SSH key the
//   agent lost for a moment); after a second failure it is cut from the remote-tracking ref as the last
//   fetch left it, with a warning that it may be stale, rather than refused.
// - again: a reviewed card's branch checked out at the same path once more. No new branch and no base:
//   the branch is there with the pull request on it. The review holds the queue already.
//   `leavesSetUp` installs nothing in it: an agent in the sandbox writes the project's branches, so an install the
//   app runs there would run what the agent wrote with the person's full rights. The worker does it itself.
//
// Each other one gets the project's packages installed from its lockfile once it is added, so the agent in it can
// run the checks straight away rather than meeting `vitest: command not found` (workflow-decision-3 says
// what it costs), or, when its projects.yaml entry names a `worktreeSetup`, that command run by the shell
// in its place. A failed install or setup is logged; the worktree stays.

type WorktreeMakeInput =
  | { kind: 'card'; projectPath: string; title: string; cardId: string; base: BaseBranch }
  | { kind: 'throwaway'; projectPath: string; title: string; from?: string; leavesSetUp?: boolean }
  | { kind: 'again'; projectPath: string; worktreePath: string; branch: string };

type WorktreeMakePorts = {
  git(gitArguments: string[], cwd: string, options?: GitOptions): Promise<string>;
  baseBranch(projectPath: string): Promise<BaseBranch>;
  newId(): string;
  queue<T>(projectPath: string, run: () => Promise<T>): Promise<T>;
  exists(path: string): boolean;
  // The install program, run in the worktree, with the project's folder as DASHBOARD_PROJECT_PATH.
  // Throws when it fails, as execFile does.
  install(program: string, programArguments: string[], cwd: string, projectPath: string): Promise<unknown>;
  // Of a throwaway's input.
  leavesSetUp?: true;
  // The project's projects.yaml worktreeSetup, '' for none.
  setup(projectPath: string): string;
  // The folder the project's new worktrees go in (projectWorktreesRoot).
  worktreesRoot(projectPath: string): string;
  // A file's text, null when there is none; and a file written whole, its folder made if need be.
  readText(path: string): string | null;
  writeText(path: string, text: string): void;
  platform: NodeJS.Platform;
  log(draft: LogDraft): void;
  // Resolves after `milliseconds`: setTimeout's, instant in a test.
  pause(milliseconds: number): Promise<void>;
};

// `warning`: what the caller should say beside the path, as the throwaway's stale base.
// `toSetUp`: the command that was left to its worker, when there is one.
export type MadeWorktree = { output: string; branch: string; worktreePath: string; warning?: string; toSetUp?: string };

// What card.ship asks for and gets back: the card kind of the input and the answer, so a field added
// here reaches the ship's port without another copy to keep in step.
export type ShipWorktreeRequest = Omit<Extract<WorktreeMakeInput, { kind: 'card' }>, 'kind'>;
export type ShipWorktree = Pick<MadeWorktree, 'branch' | 'worktreePath'>;

function read(raw: Record<string, unknown>): WorktreeMakeInput | null {
  const { kind, projectPath } = raw;
  if (!isFilledText(projectPath)) return null;
  const { base } = raw;
  if (kind === 'card' && isFilledText(raw.title) && isFilledText(raw.cardId) && isRecord(base) && isFilledText(base.remote) && isFilledText(base.branch)) {
    return { kind, projectPath, title: raw.title, cardId: raw.cardId, base: { remote: base.remote, branch: base.branch } };
  }
  if (kind === 'throwaway' && isFilledText(raw.title)) {
    const words = { kind, projectPath, title: raw.title, leavesSetUp: raw.leavesSetUp === true } as const;
    if (raw.from === undefined) return words;
    return isFilledText(raw.from) ? { ...words, from: raw.from } : null;
  }
  if (kind === 'again' && isFilledText(raw.worktreePath) && isFilledText(raw.branch)) {
    return { kind, projectPath, worktreePath: raw.worktreePath, branch: raw.branch };
  }
  return null;
}

// The install that writes nothing the lockfile does not already say, by the manager the lockfile names
// (as the package manager guard reads it); null for a folder with no lockfile, or two that disagree.
export function frozenInstall(folder: string, exists: (path: string) => boolean): string[] | null {
  const manager = nearestLockfile(folder, exists)?.manager;
  if (manager === undefined) return null;
  return manager === 'npm' ? ['npm', 'ci'] : [manager, 'install', '--frozen-lockfile'];
}

// A frozen install with the store warm takes a second (workflow-decision-3); a cold npm ci, minutes. The
// ship holds the project's queue meanwhile, so one that hangs is stopped at this, not left to hold it.
export const INSTALL_TIMEOUT_MS = 5 * 60 * 1000;

// Why an install failed: pnpm says it on stdout (`ERR_PNPM_OUTDATED_LOCKFILE …`), npm at the top of stderr
// above its whole help, and execFile's message carries only stderr. So ten lines of both from the first
// that names an error, else their last ten, else the error itself. One killed at the time limit says so
// first, or its last warnings would read as the reason.
export function installFailure(error: unknown): string {
  if (!isRecord(error)) return failureText(error);
  const stopped = error.killed === true ? `stopped after ${INSTALL_TIMEOUT_MS / 60_000} minutes` : '';
  const lines = `${String(error.stdout ?? '')}\n${String(error.stderr ?? '')}`.trim().split('\n');
  if (lines.join('') === '') return stopped || failureText(error);
  const first = lines.findIndex((line) => /\berr(or\b|_)/i.test(line));
  const output = (first === -1 ? lines.slice(-10) : lines.slice(first, first + 10)).join('\n');
  return stopped === '' ? output : `${stopped}: ${output}`;
}

// A projects.yaml worktreeSetup as the program that runs it: the sh a job runs by.
export function setupCommand(setup: string, platform: NodeJS.Platform): string[] {
  return [posixShell(platform), '-c', setup];
}

// The same for the worker the setup was left to, as it types it.
function setupLeft(ports: WorktreeMakePorts, projectPath: string, worktreePath: string): string | undefined {
  const setup = ports.setup(projectPath);
  return setup === '' ? frozenInstall(worktreePath, ports.exists)?.join(' ') : `export DASHBOARD_PROJECT_PATH=${posixQuoted(projectPath)}; ${setup}`;
}

// The project's worktreeSetup in the worktree, else its frozen install if it has a lockfile; a failure
// is a warning in the log.
async function installed(ports: WorktreeMakePorts, projectPath: string, worktreePath: string): Promise<void> {
  const setup = ports.setup(projectPath);
  const install = setup === '' ? frozenInstall(worktreePath, ports.exists) : setupCommand(setup, ports.platform);
  if (install === null) return;
  const [program, ...programArguments] = install;
  try {
    await ports.install(program, programArguments, worktreePath, projectPath);
  } catch (error) {
    const message = `${setup || install.join(' ')} failed in ${worktreePath}: ${installFailure(error)}`;
    ports.log({ level: 'warn', kind: 'worktree', project: projectPath, message });
  }
}

// Where a new worktree goes: in the project's worktrees folder, its line in the exclude first when that
// folder is inside the checkout. The exclude is found through git, since a project opened at a linked
// worktree has a `.git` file, not a folder, and the line is under the project's place in its repository
// (`--show-prefix`), since the exclude's lines start at the repository's top: a project at
// packages/api excludes `/packages/api/.worktrees/`. One that cannot be written is a warning: the worktree works,
// and the checkout's status names its folder.
async function newPath(ports: WorktreeMakePorts, projectPath: string, name: string): Promise<string> {
  const root = ports.worktreesRoot(projectPath);
  const inProject = excludeLine(projectPath, root);
  if (inProject !== null) {
    let line = inProject;
    try {
      const [prefix = '', excludePath = ''] = (await ports.git(['rev-parse', '--show-prefix', '--git-path', 'info/exclude'], projectPath)).split('\n');
      line = `/${prefix}${inProject.slice(1)}`;
      const file = resolve(projectPath, excludePath.trim());
      const text = excludeWith(ports.readText(file) ?? '', line);
      if (text !== null) ports.writeText(file, text);
    } catch (error) {
      ports.log({ level: 'warn', kind: 'worktree', project: projectPath, message: `could not add ${line} to .git/info/exclude: ${failureText(error)}` });
    }
  }
  return join(root, name);
}

async function made(ports: WorktreeMakePorts, projectPath: string, branch: string, worktreePath: string): Promise<MadeWorktree> {
  const worktree = { output: `made ${worktreePath} on ${branch}`, branch, worktreePath };
  if (ports.leavesSetUp) return { ...worktree, toSetUp: setupLeft(ports, projectPath, worktreePath) };
  await installed(ports, projectPath, worktreePath);
  return worktree;
}

// A worktree at a ref that is there already: git checks a branch out, and stands detached at anything else.
function addAt(ports: WorktreeMakePorts, projectPath: string, worktreePath: string, ref: string): Promise<string> {
  return ports.git(['worktree', 'add', worktreePath, ref], projectPath);
}

// The name for a new worktree's branch and folder: the title's, with `id` to break a tie, clear of every
// branch and every worktree folder, so a folder left on disk with no branch does not fail the add.
async function freeName(ports: WorktreeMakePorts, projectPath: string, title: string, id: string): Promise<string> {
  const [heads, listed] = await Promise.all([
    ports.git(['for-each-ref', '--format=%(refname:short)', 'refs/heads'], projectPath),
    ports.git(['worktree', 'list', '--porcelain'], projectPath),
  ]);
  const folders = parseEveryWorktree(listed, projectPath).map((worktree) => baseName(worktree.worktreePath));
  return branchNameFor(title, id, [...heads.split('\n'), ...folders].filter((name) => name !== ''));
}

// A throwaway at `from`, in a folder named as a new branch would be. Its branch is the one git checked
// out, brought up to its remote, else the `from` it stands at.
async function atRef(ports: WorktreeMakePorts, projectPath: string, title: string, id: string, from: string): Promise<MadeWorktree> {
  const worktreePath = await newPath(ports, projectPath, await freeName(ports, projectPath, title, id));
  await addAt(ports, projectPath, worktreePath, from);
  const branch = (await ports.git(['rev-parse', '--abbrev-ref', 'HEAD'], worktreePath)).trim();
  if (branch === 'HEAD') return made(ports, projectPath, from, worktreePath);
  const warning = await fastForwarded(ports, projectPath, worktreePath, branch);
  const worktree = await made(ports, projectPath, branch, worktreePath);
  return warning === undefined ? worktree : { ...worktree, warning };
}

// git checks out a local branch as it stands, and an earlier `--from` of the same branch left one
// behind, so a second review would read the first's commits. So it is fast-forwarded to its upstream;
// one with no upstream is left as it is, and one that has diverged is kept with a warning. Its refusal
// is read as a fetch's, on one line, not through fastForwardFailure: git has just added the worktree,
// so there is no untracked file in it for git to refuse over and name.
async function fastForwarded(ports: WorktreeMakePorts, projectPath: string, worktreePath: string, branch: string): Promise<string | undefined> {
  try {
    await ports.git(fastForwardWords('@{upstream}'), worktreePath);
    return undefined;
  } catch (error) {
    const reason = fetchFailure(error);
    if (/no upstream configured/i.test(reason)) return undefined;
    const warning = `${branch} could not be brought up to its remote, so the worktree is at the local branch as it stood: ${reason}`;
    ports.log({ level: 'warn', kind: 'worktree', project: projectPath, message: warning });
    return warning;
  }
}

// A new branch off <remote>/<base>.
async function newBranch(ports: WorktreeMakePorts, projectPath: string, title: string, id: string, base: BaseBranch): Promise<MadeWorktree> {
  const branch = await freeName(ports, projectPath, title, id);
  const worktreePath = await newPath(ports, projectPath, branch);
  await ports.git(['worktree', 'add', '-b', branch, worktreePath, `${base.remote}/${base.branch}`], projectPath);
  return made(ports, projectPath, branch, worktreePath);
}

// Each try at the base's fetch is stopped at this, so a dead network holds the queue two minutes, not
// two of however long ssh waits.
export const FETCH_TIMEOUT_MS = 60_000;
export const FETCH_RETRY_PAUSE_MS = 1_000;

// Whether a failed fetch is worth a second try: anything but a branch the remote does not have, which
// fails the same way every time. Unlike the board sync's droppedConnection, a refused key is tried
// again (workers-decision-10).
function fetchWorthRetrying(error: unknown): boolean {
  return !/couldn't find remote ref/i.test(fetchFailure(error));
}

// Why a fetch failed, on one line: the time limit when it stopped it, else the stderr line naming the
// error (`fatal:`, `denied`), else stderr's first line, else the error itself.
export function fetchFailure(error: unknown): string {
  if (!isRecord(error)) return failureText(error);
  if (error.killed === true) return `stopped after ${FETCH_TIMEOUT_MS / 1000} seconds`;
  const lines = String(error.stderr ?? '').split('\n').map((line) => line.trim()).filter((line) => line !== '');
  return lines.find((line) => /fatal:|denied/i.test(line)) ?? lines[0] ?? failureText(error).split('\n')[0];
}

// One try at a fetch of `fetched`, capped at FETCH_TIMEOUT_MS. The ship and the throwaway both call it,
// so neither can leave the cap out.
export function fetchOnce(run: WorktreeMakePorts['git'], projectPath: string, fetched: string[]): Promise<string> {
  return run(['fetch', ...fetched], projectPath, { timeout: FETCH_TIMEOUT_MS });
}

// The base fetched, a pause later once more if the first try fails; the warning to give when neither
// worked. `fetched` is what to fetch, `cutFrom` the ref the worktree is then cut from.
async function fetchedBase(ports: WorktreeMakePorts, projectPath: string, fetched: string[], cutFrom: string): Promise<string | undefined> {
  const fetchBase = () => fetchOnce(ports.git, projectPath, fetched);
  try {
    await fetchBase().catch(async (error: unknown) => {
      if (!fetchWorthRetrying(error)) throw error;
      await ports.pause(FETCH_RETRY_PAUSE_MS);
      return fetchBase();
    });
    return undefined;
  } catch (error) {
    const warning = `fetching ${fetched.join(' ')} failed, so the worktree is cut from ${cutFrom} as last fetched and may be stale: ${fetchFailure(error)}`;
    ports.log({ level: 'warn', kind: 'worktree', project: projectPath, message: warning });
    return warning;
  }
}

export const worktreeMake = action<WorktreeMakePorts, WorktreeMakeInput, MadeWorktree>('worktree.make', {
  words: [],
  input: (raw) => read(raw) ?? { refused: 'the worktree to make was not one the app could read' },
  async run(ports, input) {
    const { projectPath } = input;
    if (input.kind === 'card') return newBranch(ports, projectPath, input.title, input.cardId, input.base);
    if (input.kind === 'throwaway') {
      // The only kind whose caller holds no queue, so the only one that takes it. The queue is not
      // re-entrant: the ship's and the review's taking it again would wait on themselves.
      return ports.queue(projectPath, async () => {
        const base = await ports.baseBranch(projectPath);
        const { from, title, leavesSetUp } = input;
        // A hook the agent put on its branch would run here as an install does.
        const git: WorktreeMakePorts['git'] = (words, cwd, options) => ports.git([...NO_HOOKS, ...words], cwd, options);
        const own = leavesSetUp ? { ...ports, git, leavesSetUp } : ports;
        const id = ports.newId();
        // With --from, the base's whole remote, so a branch pushed there since is there to work on.
        const fetchWarning = from === undefined
          ? await fetchedBase(ports, projectPath, [base.remote, base.branch], `${base.remote}/${base.branch}`)
          : await fetchedBase(ports, projectPath, [base.remote], from);
        const worktree = from === undefined ? await newBranch(own, projectPath, title, id, base) : await atRef(own, projectPath, title, id, from);
        const warning = [fetchWarning, worktree.warning].filter((line) => line !== undefined).join('; ');
        return warning === '' ? worktree : { ...worktree, warning };
      });
    }
    await addAt(ports, projectPath, input.worktreePath, input.branch);
    return made(ports, projectPath, input.branch, input.worktreePath);
  },
});
