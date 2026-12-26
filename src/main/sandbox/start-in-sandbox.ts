import { lstatSync, mkdirSync, statSync } from 'node:fs';
import { homedir, userInfo } from 'node:os';
import path from 'node:path';
import { Worker } from 'node:worker_threads';
import { gitMessage } from '../app/git';
import { retargeted, type ScopedCommand } from '../processes/scope';
import { spawnScoped } from '../processes/spawn-scoped';
import { failureText } from '../../shared/errors/failure';
import { posixQuoted } from '../../shared/panes/shell';
import { makeClosedPaths, withinReach } from './closed-paths';
import { isOwnGitFolder, isRecordedWorktree, readGitFacts } from './git-facts';
import { outsidePrograms } from './outside-programs';
import { realRequest } from './real-request';
import { heldSwitches, NO_SANDBOX_ON_WINDOWS, workingFolder, type SandboxRequest, type SandboxRole } from './sandbox-request';
import { linkNote, sandboxRules } from './sandbox-rules';
import type { RuntimeReply, RuntimeRequest } from './sandbox-runtime-worker.mjs';
import { turnCheck, type TurnCheck } from './turn-check';

type ChildProcess = ReturnType<typeof spawnScoped>;

export type Program = { program: string; programArguments: string[] };

type Started = {
  process: ChildProcess;
  // Settles once the program has ended and what was made for it is gone.
  ended: Promise<End>;
  // What the switches ask for and this start does not hold, for the person to read.
  notes: string[];
};

// `refused`: nothing was started, and why. Starting it with the sandbox switched off is for the caller
// to decide (agents-decision-6); this never does that by itself.
export type SandboxStart =
  | { refused: string }
  // `look`: finds what the program changed that runs outside, at the ends of a turn and once it has ended.
  // `release`: for the caller, after the last look.
  | (Started & { isProtected: true } & TurnCheck)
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
const UNTRIED_ON_A_MAC = 'The sandbox has not been tried on a Mac yet.';

// `reason`: why the app itself stopped the program, when it did.
type End = { code: number | null; signal: NodeJS.Signals | null; reason?: string };

// The end of a child that did start, with `cleanUp` done either way. One that cannot start rejects here.
async function running(start: () => ChildProcess, cleanUp: () => Promise<void> = async () => {}): Promise<{ process: ChildProcess; ended: Promise<End> }> {
  try {
    const child = start();
    const closed = new Promise<End>((resolve) => { child.on('close', (code, signal) => resolve({ code, signal })); });
    await new Promise<void>((resolve, reject) => {
      child.once('spawn', resolve);
      child.on('error', reject);
    });
    return { process: child, ended: closed.finally(cleanUp) };
  } catch (error: unknown) {
    await cleanUp();
    throw error;
  }
}

const cannotStart = (reason: string): { refused: string } => ({ refused: `The sandbox cannot start: ${reason}` });

export const otherGitFolder = (folder: string, found: string, expected: string | null): string =>
  `the git folder of ${folder} is now ${found}, and it was ${expected ?? 'none'}. An agent could have changed that to reach another project.`;

// A message of several lines keeps its end: git's can be a command to copy.
const withFullStop = (message: string): string => (message.includes('\n') || message.endsWith('.') ? message : `${message}.`);

function askRuntime(thread: Worker, failed: Promise<unknown>): Promise<RuntimeReply> {
  return new Promise((resolve) => {
    thread.once('message', resolve);
    void failed.then((error) => resolve({ failed: error }));
    thread.once('exit', () => resolve({ refused: 'its thread stopped.' }));
  });
}

function spawnIn(role: SandboxRole, env: Record<string, string>, scope: ScopedCommand, { program, programArguments }: Program): ChildProcess {
  return spawnScoped(retargeted(scope, program, programArguments), { cwd: workingFolder(role), env, stdio: 'pipe' });
}

async function startProtected(asked: SandboxRequest, { program, programArguments }: Program, options: StartOptions): Promise<SandboxStart> {
  const { runtimeFile, scope, home = homedir(), platform = process.platform } = options;
  const real = realRequest(asked, home);
  if ('refused' in real) return cannotStart(real.refused);
  const { request } = real;
  const folder = workingFolder(request);
  if (!statSync(folder, { throwIfNoEntry: false })?.isDirectory()) return cannotStart(`there is no folder ${folder}.`);
  // The manager works in no project, even when its folder happens to be inside one.
  const git = request.role === 'manager' ? null : await readGitFacts(folder, { withSubmodules: !request.switches.submoduleCommits });
  // What main puts in a worktree's place, or in its `.git`, would choose what is opened.
  if (request.role === 'worker' && (git === null || !isRecordedWorktree(folder, git))) return cannotStart(`git has no linked worktree on record at ${workingFolder(asked)}.`);
  if (git !== null && !isOwnGitFolder(git, request.gitFolder)) return cannotStart(otherGitFolder(folder, git.shared, request.gitFolder));
  const rules = sandboxRules(request, { home, userId: userInfo().uid, git });
  const outside = outsidePrograms(process.env.PATH ?? '', rules.mayWrite);
  // A spawn looks a bare name up on the PATH it passes on, which is the program's.
  const scopeFile = scope.unit === null || path.isAbsolute(scope.file) ? scope.file : outside.find(scope.file);
  if (scopeFile === undefined) return cannotStart(`${scope.file} is not installed.`);
  for (const name of [...rules.foldersToMake, request.recordsFolder]) mkdirSync(name, { recursive: true });
  const closed = withinReach(rules.closed, rules.mayWrite);
  // Not under a link: the file would be made wherever it leads.
  const needed = rules.needed.filter(({ path: name, made }) => (made?.kind === 'file' && made.needed === 'always') || lstatSync(path.dirname(name), { throwIfNoEntry: false })?.isDirectory());
  const { giveBack, links } = makeClosedPaths([...closed, ...rules.opened, ...needed], {
    project: git?.shared ?? folder, repository: git, recordsFolder: request.recordsFolder, mayWrite: rules.mayWrite,
  });
  // What is there now is what the first look compares with, so before anything of the program runs.
  const check = await turnCheck({
    recordsFolder: request.recordsFolder, git, mayWrite: rules.mayWrite, hookNotice: request.switches.hookNotice,
    closed: [...closed, ...rules.closedLinks], settingsFolders: rules.settingsFolders, settingsBelow: rules.settingsBelow,
  }).catch((error: unknown) => {
    giveBack();
    throw error;
  });
  const { mayWrite, hidden, shown, network, temporaryFolder } = rules;
  const inside: RuntimeRequest = {
    command: [program, ...programArguments].map(posixQuoted).join(' '),
    closed: closed.map(({ path: name }) => name), mayWrite, hidden, shown, network, temporaryFolder,
    searchPath: outside.searchPath, bwrapPath: outside.find('bwrap'), socatPath: outside.find('socat'),
  };
  const thread = new Worker(path.resolve(runtimeFile), { workerData: inside });
  const threadFailed = new Promise<unknown>((resolve) => { thread.once('error', resolve); });
  const threadEnded = new Promise<void>((resolve) => { thread.once('exit', () => resolve()); });
  const finish = async (): Promise<void> => {
    thread.postMessage('ended');
    await threadEnded;
    giveBack();
  };
  const reply = await askRuntime(thread, threadFailed);
  if (!('command' in reply)) {
    await finish();
    check.release();
    return cannotStart('refused' in reply ? reply.refused : withFullStop(failureText(reply.failed)));
  }
  // One command line, so the shell gives way to it and a kill reaches the sandbox itself.
  const shell = { program: '/bin/sh', programArguments: ['-c', `exec ${reply.command}`] };
  const child = await running(() => spawnIn(request, rules.environment, { ...scope, file: scopeFile }, shell), finish).catch((error: unknown) => {
    check.release();
    throw error;
  });
  // The proxy lives in the thread: without it a program behind the proxy reaches nothing, so it stops.
  let stoppedFor: string | undefined;
  if (network.kind === 'proxy') {
    void threadFailed.then((error) => {
      if (child.process.kill()) stoppedFor = `The sandbox's proxy stopped: ${failureText(error)}.`;
    });
  }
  const ended = child.ended.then((end) => (stoppedFor === undefined ? end : { ...end, reason: stoppedFor }));
  return { ...check, process: child.process, ended, notes: [...real.notes, ...rules.notes, ...links.map(linkNote), ...check.notes, ...(platform === 'darwin' ? [UNTRIED_ON_A_MAC] : [])], isProtected: true };
}

const READ_ONLY_NEEDS_SANDBOX = 'Read only is held by the sandbox, so nothing was started.';

export async function startInSandbox(asked: SandboxRequest, program: Program, options: StartOptions): Promise<SandboxStart> {
  const request = { ...asked, switches: heldSwitches(asked) };
  if (!request.switches.sandbox) {
    if (request.readOnly && !request.mayGoWithout) return { refused: READ_ONLY_NEEDS_SANDBOX };
    const child = await running(() => spawnIn(request, request.environment, options.scope, program));
    return { ...child, notes: [], isProtected: false, reason: SWITCHED_OFF };
  }
  if ((options.platform ?? process.platform) === 'win32') return { refused: NO_SANDBOX_ON_WINDOWS };
  try {
    return await startProtected(request, program, options);
  } catch (error: unknown) {
    return cannotStart(withFullStop(gitMessage(error)));
  }
}
