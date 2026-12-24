import { mkdirSync } from 'node:fs';
import { homedir, userInfo } from 'node:os';
import path from 'node:path';
import { Worker } from 'node:worker_threads';
import { realPath } from '../app/real-path';
import { retargeted, type ScopedCommand } from '../processes/scope';
import { spawnScoped } from '../processes/spawn-scoped';
import { posixQuoted } from '../../shared/panes/shell';
import { makeClosedPaths, withinReach } from './closed-paths';
import { readGitFacts } from './git-facts';
import { outsidePrograms } from './outside-programs';
import { workingFolder, type SandboxRequest } from './sandbox-request';
import { sandboxRules } from './sandbox-rules';
import type { RuntimeReply, RuntimeRequest } from './sandbox-runtime-worker.mjs';

type ChildProcess = ReturnType<typeof spawnScoped>;

export type Program = { program: string; programArguments: string[] };

type Started = {
  process: ChildProcess;
  // Settles once the program has ended and what was made for it is gone.
  ended: Promise<End>;
  // What the switches ask for and this start does not hold, for the person to read.
  notes: string[];
};

// `refused`: nothing was started, and why. The caller starts it again with the sandbox switched off if
// the person wants it all the same; this never does that by itself.
export type SandboxStart =
  | { refused: string }
  | (Started & { isProtected: true })
  | (Started & { isProtected: false; reason: string });

export type StartOptions = {
  // The library's thread, as a file node can run.
  runtimeFile: string;
  // The agent's own systemd scope, with its memory cap; the sandbox starts in it.
  scope: ScopedCommand;
  home?: string;
  platform?: NodeJS.Platform;
};

export const SWITCHED_OFF = 'The sandbox is switched off.';
export const NO_SANDBOX_ON_WINDOWS = 'The sandbox cannot start: there is none on Windows.';
const UNTRIED_ON_A_MAC = 'The sandbox has not been tried on a Mac yet.';

type End = { code: number | null; signal: NodeJS.Signals | null };

// The end of a child that did start, with `cleanUp` done either way. One that cannot start rejects here.
async function running(child: ChildProcess, cleanUp: () => Promise<void> = async () => {}): Promise<{ process: ChildProcess; ended: Promise<End> }> {
  const closed = new Promise<End>((resolve) => { child.on('close', (code, signal) => resolve({ code, signal })); });
  try {
    await new Promise<void>((resolve, reject) => {
      child.once('spawn', resolve);
      child.on('error', reject);
    });
  } catch (error: unknown) {
    await cleanUp();
    throw error;
  }
  return { process: child, ended: closed.finally(cleanUp) };
}

const linkNote = (link: string): string => `${link} is a link, which the sandbox cannot hold in place: the agent can put a file of its own there.`;

function askRuntime(thread: Worker): Promise<RuntimeReply> {
  return new Promise((resolve) => {
    thread.once('message', resolve);
    thread.once('error', (error) => resolve({ refused: `${error.message}.` }));
    thread.once('exit', () => resolve({ refused: 'its thread stopped.' }));
  });
}

// A folder on the PATH by where it really is: fnm's are links in the runtime folder, which is hidden, and
// the program would quietly get another version of Node.
function resolvedPath(environment: Record<string, string>): Record<string, string> {
  if (environment.PATH === undefined) return environment;
  const folders = environment.PATH.split(path.delimiter).map((folder) => (path.isAbsolute(folder) ? realPath(folder) : folder));
  return { ...environment, PATH: folders.join(path.delimiter) };
}

// Starts any program inside the sandbox, with the limits the request's switches ask for.
export async function startInSandbox(request: SandboxRequest, { program, programArguments }: Program, options: StartOptions): Promise<SandboxStart> {
  const { runtimeFile, scope, home = homedir(), platform = process.platform } = options;
  const folder = workingFolder(request);
  const run = (into: ScopedCommand, file: string, args: string[], env: Record<string, string>): ChildProcess => spawnScoped(retargeted(into, file, args), { cwd: folder, env, stdio: 'pipe' });
  if (!request.switches.sandbox) {
    return { ...await running(run(scope, program, programArguments, request.environment)), notes: [], isProtected: false, reason: SWITCHED_OFF };
  }
  if (platform === 'win32') return { refused: NO_SANDBOX_ON_WINDOWS };

  // The manager works in no project, even when its folder happens to be inside one.
  const git = request.role === 'manager' ? null : await readGitFacts(folder, { withSubmodules: !request.switches.submoduleCommits });
  const rules = sandboxRules({ ...request, environment: resolvedPath(request.environment) }, { home, userId: userInfo().uid, git });
  const outside = outsidePrograms(process.env.PATH ?? '', rules.mayWrite);
  // A spawn looks a bare name up on the PATH it passes on, which is the program's.
  const scopeFile = scope.unit === null || path.isAbsolute(scope.file) ? scope.file : outside.find(scope.file);
  if (scopeFile === undefined) return { refused: `The sandbox cannot start: ${scope.file} is not installed.` };
  for (const name of [...rules.foldersToMake, request.recordsFolder]) mkdirSync(name, { recursive: true });
  const closed = withinReach(rules.closed, rules.mayWrite);
  const { giveBack, links } = makeClosedPaths(closed, {
    project: git?.shared ?? realPath(folder), repository: git, recordsFolder: request.recordsFolder, mayWrite: rules.mayWrite,
  });
  const { mayWrite, hidden, shown, network, temporaryFolder } = rules;
  const inside: RuntimeRequest = {
    command: [program, ...programArguments].map(posixQuoted).join(' '),
    closed: closed.map(({ path: name }) => name), mayWrite, hidden, shown, network, temporaryFolder,
    searchPath: outside.searchPath, bwrapPath: outside.find('bwrap'), socatPath: outside.find('socat'),
  };
  const thread = new Worker(path.resolve(runtimeFile), { workerData: inside });
  const threadEnded = new Promise<void>((resolve) => { thread.once('exit', () => resolve()); });
  const finish = async (): Promise<void> => {
    thread.postMessage('ended');
    await threadEnded;
    giveBack();
  };
  const reply = await askRuntime(thread);
  if ('refused' in reply) {
    await finish();
    return { refused: `The sandbox cannot start: ${reply.refused}` };
  }
  // One command line, so the shell gives way to it and a kill reaches the sandbox itself.
  const child = run({ ...scope, file: scopeFile }, '/bin/sh', ['-c', `exec ${reply.command}`], rules.environment);
  // The proxy lives in the thread: without it a program behind the proxy reaches nothing, so it stops.
  thread.on('error', () => child.kill());
  return { ...await running(child, finish), notes: [...rules.notes, ...links.map(linkNote), ...(platform === 'darwin' ? [UNTRIED_ON_A_MAC] : [])], isProtected: true };
}
