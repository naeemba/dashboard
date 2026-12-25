import { execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';
import { failureText } from '../../shared/errors/failure';

const runCommand = promisify(execFile);

// execFile, never a shell, so a card titled with a quote in it cannot become a command. Awaited
// rather than sync: main is the process every pane's bytes flow through, and a fetch on a slow
// network would otherwise stop all five shells painting until it returned.
//
// trimEnd, never trim. git's porcelain formats put fixed-width status columns before each path, and a
// change that is not staged leaves the leading column blank. A leading trim takes that blank away on
// the first line only, which shifts its path one character left — and a reader that counts columns
// then gets a path that is not the one git named. Only the trailing newline is ours to drop.
//
// `timeout` kills git after that many milliseconds, for a fetch or a push that would otherwise wait on
// a dead network for minutes; `environment` is laid over the process's own.
// `input` is written to the program's standard input, which is closed after it.
export type GitOptions = { timeout?: number; environment?: Record<string, string>; input?: string };

// The project's hooks are for its code, not for a board commit made beside it: a pre-push `npm test`
// there is minutes of waiting per card, a post-checkout or post-merge `npm install` a full install.
// Passed to every git call the create-task program and the board's git sync make that writes, and to
// the push of a clean merge `pr wait` and `pr land` make (pushCleanMerge).
export const NO_HOOKS = ['-c', 'core.hooksPath=/dev/null'];

// The PATH every program here runs on, when the process's own will not do: the app, started from the
// Dock, has no Homebrew on its PATH, so gh failed with `spawn gh ENOENT` and no pull request was
// checked. core.ts hands in the reader of the login shell's PATH (shell-path.ts), and it is read at
// once, so the shell has usually answered before the first git call waits on it. The `dashboard`
// command never does: it runs in a pane, whose PATH already has gh, and a shell per call would cost it.
// `pathNow` is the last PATH read, for the blocking calls below, which cannot wait for one.
let readProgramPath: (() => Promise<string>) | undefined;
let pathNow: string | undefined;
export function runProgramsOn(read: (() => Promise<string>) | undefined): void {
  readProgramPath = read;
  pathNow = undefined;
  void programPath();
}

async function programPath(): Promise<string | undefined> {
  const read = readProgramPath;
  if (read === undefined) return undefined;
  const searchPath = await read();
  if (readProgramPath === read) pathNow = searchPath;
  return searchPath;
}

// A program's environment: the process's own when nothing is laid over it, else the PATH and then the
// caller's own variables over it, the caller's last so a PATH of its own still wins.
export function programEnvironment(base: NodeJS.ProcessEnv, searchPath: string | undefined, environment: Record<string, string> | undefined): NodeJS.ProcessEnv | undefined {
  if (searchPath === undefined && environment === undefined) return undefined;
  return { ...base, ...(searchPath === undefined ? {} : { PATH: searchPath }), ...environment };
}

// Every git the app runs, whatever folder it runs in. A folder inside a cloned project can be laid out
// as a bare repository whose config sets core.fsmonitor to a command, and git, run there, finds that
// repository and runs the command: opening the folder in the Explorer ran it. explicit takes a bare
// repository only when GIT_DIR or --git-dir names it, as the board's publish does; fsmonitor is off so
// no repository's config names a program git starts.
export const SAFE_GIT = ['-c', 'safe.bareRepository=explicit', '-c', 'core.fsmonitor=false'];

export async function git(gitArguments: string[], cwd: string, options: GitOptions = {}): Promise<string> {
  return runProgram('git', [...SAFE_GIT, ...gitArguments], cwd, options);
}

// Who this machine is in a project: its user.name, which a repository can set apart from the global
// one, or undefined when neither the repository nor the global config sets one (git exits 1). Outside
// a repository git still reads the global name. A card's assignee.
export async function gitUserName(cwd: string): Promise<string | undefined> {
  const name = await git(['config', '--get', 'user.name'], cwd).catch(() => '');
  return name.trim() === '' ? undefined : name.trim();
}

// git's own sentence from a failed call when it gave one: what a board sync's lostRace reads, and what
// fastForwardFailure turns into a line.
export function gitMessage(error: unknown): string {
  const stderr = (error as { stderr?: unknown } | null)?.stderr;
  return typeof stderr === 'string' && stderr.trim() !== '' ? stderr.trim() : failureText(error);
}

// The same, or that git was stopped for taking longer than `timeout`, the timeout it was run with: a git
// killed on its timeout says nothing of its own.
export function gitFailure(error: unknown, timeout: number): string {
  return (error as { killed?: unknown } | null)?.killed === true ? `stopped after ${timeout / 1000} seconds` : gitMessage(error);
}

// The same, blocking: for the few local calls whose caller must not be interleaved with another write
// in this process (the board sync's fast-forward). Never for anything that touches the network. On the
// PATH the calls above last read, so one sync runs one git; the app's own before any was read.
export function gitNow(gitArguments: string[], cwd: string): string {
  const env = programEnvironment(process.env, pathNow, undefined);
  return execFileSync('git', [...SAFE_GIT, ...gitArguments], { cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 }).trimEnd();
}

// The same, null when git fails: for a question whose "no" is git exiting non-zero.
export function gitNowOrNull(gitArguments: string[], cwd: string): string | null {
  try {
    return gitNow(gitArguments, cwd);
  } catch {
    return null;
  }
}

// The same for another program: gh and glab asking about pull requests.
export async function runProgram(program: string, programArguments: string[], cwd: string, options: GitOptions = {}): Promise<string> {
  const running = runCommand(program, programArguments, {
    cwd,
    maxBuffer: 64 * 1024 * 1024,
    timeout: options.timeout,
    env: programEnvironment(process.env, await programPath(), options.environment),
  });
  if (options.input !== undefined) {
    // A program that exits before reading all of it closes the pipe: its exit code is the answer, the EPIPE is not.
    running.child.stdin?.on('error', () => {});
    running.child.stdin?.end(options.input);
  }
  const { stdout } = await running;
  return stdout.trimEnd();
}

// The project's files: git's tracked ones and the untracked it does not ignore, less the tracked ones
// deleted from the working tree but not yet staged as deleted. -z, so a path in any language comes back
// as written rather than C-quoted. A folder that is not a repository lists none rather than walking
// node_modules.
export async function projectFiles(projectPath: string): Promise<string[]> {
  const listed = (listArguments: string[]) => git(['ls-files', '-z', ...listArguments], projectPath).then((list) => list.split('\0').filter(Boolean));
  return Promise.all([listed(['--cached', '--others', '--exclude-standard']), listed(['--deleted'])]).then(([files, deleted]) => {
    const gone = new Set(deleted);
    return files.filter((file) => !gone.has(file));
  }, () => []);
}
