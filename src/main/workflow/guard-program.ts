import { boardGuard } from '../board/board-guard';
import { runningAppGuard, type ProcessList } from './running-app-guard';
import { procProcesses } from '../processes/process-table';
import { packageManagerGuard } from './package-manager-guard';
import { namedEditRefusal, worktreeGuard, type WorktreeList } from './worktree-guard';
import { fromSubagent, heavyRunGuard, paneMemoryGuard, loneHeavyRun, registeredRefusal, subagentStartAnswer, unregisteredRefusal } from './heavy-runs';
import { FILE_FIELDS, textField, type hookRefusal } from './hook-answer';
import { jobWaitGuard } from './job-wait-guard';
import { jobRunApproval } from './job-approval';
import type { FrictionKind } from '../../shared/friction/friction-entry';
import { paneContext, recordFriction } from '../friction/friction-log';
import { appUserDataFolder, installedUserDataFolder } from '../command/app-address';
import { jobRequestWords } from '../jobs/job-program';
import { isCommandOn } from '../../shared/features/features';
import { loadFeatureSwitches } from '../features/switches';
import { askNeverStarting } from '../workers/session-socket';
import type { SessionReply } from '../workers/session-cli';
import { gitNow } from '../app/git';
import { parseEveryWorktree } from '../../shared/ship/git-worktrees';
import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { killedAnswer, type KilledMachine } from './killed-at-cap';
import { cgroupFile, outOfMemoryKills } from '../processes/out-of-memory';
import { appCgroup } from '../processes/launch-scopes';
import { sharedToolingGuard, type ToolingDisk } from './shared-tooling-guard';
import { claudeFolder } from '../workers/language-servers';
import os from 'node:os';
import path from 'node:path';

// `board guard`, a PreToolUse hook and, as `--jobs`, a PostToolUseFailure one (killed-at-cap.ts) and a
// SubagentStart one, which tells a subagent the job queue (heavy-runs.ts's subagentStartAnswer), too:
// the board guard (board-guard.ts), the running-app guard
// (running-app-guard.ts), the package-manager guard (package-manager-guard.ts), which reads the
// lockfiles of the session's folder, the hook input's `cwd`, the worktree guard (worktree-guard.ts),
// then, in a session the app started, the heavy-run guard (heavy-runs.ts) and job-wait-guard.ts, and in a worker the
// shared-tooling guard (shared-tooling-guard.ts). The hook's input in, the
// refusal to print or ''. The
// board's refusal names the command the way the caller can run it, `$DASHBOARD_BOARD` in a pane the
// app opened (`boardVariable` set) and this program's own path outside one. `startFolder` is the
// session's (`CLAUDE_PROJECT_DIR`), the hook's `cwd` when unset.

// What the guards read of the machine, passed in so a test can stand in for it.
export type GuardMachine = {
  listProcesses: ProcessList; appFolders: readonly string[]; exists: (path: string) => boolean; listWorktrees: WorktreeList;
  tooling: Omit<ToolingDisk, 'ownFolders'>;
};

// Which guard refused, by the name the friction log files it under (docs/friction).
type GuardKind = Extract<FrictionKind, 'board' | 'running-app' | 'package-manager' | 'worktree' | 'heavy-run' | 'job-wait' | 'shared-tooling'>;
type Refusal = ReturnType<typeof hookRefusal>;

// The first guard's refusal, in their order, and which guard it was; the heavy-run guard is asked only
// in the sessions the app starts (`jobs`), less of it while the job queue is off (`queue`), the
// shared-tooling one only in a worker's.
function guardRefusal(
  inputText: string, boardVariable: string | undefined, programPath: string, machine: GuardMachine, startFolder: string | undefined,
  jobs: boolean, queue: boolean, worker: boolean,
): { refused: Refusal; kind: GuardKind; jobsOnly: boolean } | null {
  const input = JSON.parse(inputText) as { tool_name?: unknown; tool_input?: unknown; cwd?: unknown; agent_id?: unknown };
  const toolName = String(input.tool_name);
  const command = boardVariable === undefined ? programPath : '$DASHBOARD_BOARD';
  const folder = typeof input.cwd === 'string' ? input.cwd : undefined;
  // Each guard, and whether only the `--jobs` entry runs it: the plain one runs the rest.
  const guards: [GuardKind, boolean, () => Refusal | undefined][] = [
    ['board', false, () => boardGuard(toolName, input.tool_input, command, folder ?? startFolder ?? '')],
    ['running-app', false, () => runningAppGuard(toolName, input.tool_input, machine.listProcesses, machine.appFolders)],
    ['package-manager', false, () => packageManagerGuard(toolName, input.tool_input, folder, machine.exists)],
    ['worktree', false, () => worktreeGuard(toolName, input.tool_input, folder ?? '', machine.listWorktrees, startFolder)],
    ['heavy-run', true, () => {
      // The plain entry is the user's own sessions' too, which have no pane and no memory cap.
      if (!jobs) return undefined;
      return queue ? heavyRunGuard(toolName, input.tool_input, fromSubagent(input)) : paneMemoryGuard(toolName, input.tool_input);
    }],
    ['job-wait', true, () => (queue ? jobWaitGuard(toolName, input.tool_input, fromSubagent(input)) : undefined)],
    ['shared-tooling', true, () => (worker
      ? sharedToolingGuard(toolName, input.tool_input, folder ?? startFolder ?? '', toolingDisk(machine, startFolder ?? folder))
      : undefined)],
  ];
  for (const [kind, jobsOnly, guard] of guards) {
    const refused = guard();
    if (refused !== undefined) return { refused, kind, jobsOnly };
  }
  return null;
}

// The friction log's entry for a refusal as the agent read it: the call refused (its command, or the
// file it wrote) and where it was made. Recording it is the guard's, never the agent's.
function recordRefusal(input: Record<string, unknown>, kind: GuardKind, answer: string, machine: FrictionRecorder): void {
  const reason = (JSON.parse(answer) as Refusal).hookSpecificOutput.permissionDecisionReason;
  const tool = input.tool_input;
  const call = textField(tool, 'command') || textField(tool, FILE_FIELDS[String(input.tool_name)] ?? '');
  machine.record({
    kind, text: reason, ...(call === '' ? {} : { command: call }),
  }, typeof input.cwd === 'string' ? input.cwd : undefined, typeof input.session_id === 'string' ? input.session_id : undefined);
}

// Every worktree of the repository `folder` is in, as git lists them, or null outside one.
function gitWorktrees(folder: string): string[] | null {
  try {
    return parseEveryWorktree(gitNow(['worktree', 'list', '--porcelain'], folder), folder).map((worktree) => worktree.worktreePath);
  } catch {
    return null;
  }
}

// What the shared-tooling guard reads of the disk. The worktrees are listed only when a write lands
// under ~/.claude, so a call elsewhere runs no git.
function toolingDisk(machine: GuardMachine, startFolder: string | undefined): ToolingDisk {
  const ownFolders = () => (startFolder === undefined ? [] : [startFolder, ...(machine.listWorktrees(startFolder) ?? [])]);
  return { ...machine.tooling, ownFolders };
}

// Exported for its test. Where `file` really is: the deepest part of it that is there, links followed, and the rest as written.
export function existingRealPath(file: string): string {
  try {
    return realpathSync(file);
  } catch {
    const parent = path.dirname(file);
    return parent === file ? file : path.join(existingRealPath(parent), path.basename(file));
  }
}

// The real paths the links directly in `folder` point at; none when it cannot be read.
export function linkTargets(folder: string): string[] {
  try {
    return readdirSync(folder, { withFileTypes: true }).filter((entry) => entry.isSymbolicLink()).map((entry) => existingRealPath(path.join(folder, entry.name)));
  } catch {
    return [];
  }
}

// The app's answer to a job the guard registers itself for this pane, from `folder`; null outside a
// pane the app opened.
export type JobRegistration = { registerJob: (command: string, folder: string) => Promise<SessionReply | null> };

// `pane held` as the app answers it for a worktree, from `folder`: which agent is at work there, '' for
// none, null outside a pane the app opened or when the app could not be asked.
export type WorktreeHolder = { heldBy: (worktree: string, folder: string) => Promise<string | null> };

// Where a refusal is written: the hook's process records it itself (friction-log.ts), from the call's
// folder and session; a test stands in for it.
export type FrictionRecorder = {
  record: (draft: { kind: GuardKind; text: string; command?: string }, folder: string | undefined, session: string | undefined) => void;
};

// What the program prints for a hook's input: a failed call's notice (only the `--jobs` entry is
// registered for failures, in the sessions the app starts), every other event the guards' refusal.
// `jobs` is the entry of the sessions the app starts, `board guard --jobs`: a heavy run is refused
// there too, sent to the job queue (heavy-runs.ts). `worker` is a worker's, `board guard --jobs
// --worker`: a write to the tooling every session shares is refused there (shared-tooling-guard.ts).
// A lone whole run that every other guard lets through is registered by the guard itself
// (jobs-decision-11), but a workflow subagent's, which waits on its job in a call of its own
// (jobs-decision-10). The plain refusal stands when the app is not asked or does not take it. Every
// refusal is recorded in the friction log, worded as the agent read it. A job run of a check the queue
// knows that every guard lets through is answered allow (jobs-decision-16).
export async function hookAnswer(
  inputText: string, boardVariable: string | undefined, programPath: string,
  machine: GuardMachine & KilledMachine & JobRegistration & WorktreeHolder & FrictionRecorder,
  startFolder: string | undefined, jobs = false, worker = false,
): Promise<string> {
  const input = JSON.parse(inputText) as Record<string, unknown>;
  // With the queue turned off there is nowhere to send a heavy run, so it runs in the agent's own call.
  const queue = jobs && isCommandOn('job', process.env.DASHBOARD_PANE_PROJECT || null);
  if (input.hook_event_name === 'PostToolUseFailure') return jobs ? killedAnswer(input, machine, queue) : '';
  // The subagent's folder is its session's root, not where the session last cd'd: the rule it is told
  // is that project's (knowsChecks), and `src/main` holds no package.json.
  if (input.hook_event_name === 'SubagentStart') return queue ? subagentStartAnswer(startFolder ?? (typeof input.cwd === 'string' ? input.cwd : '.')) : '';
  const refusal = guardRefusal(inputText, boardVariable, programPath, machine, startFolder, jobs, queue, worker);
  const approval = queue && refusal === null ? jobRunApproval(String(input.tool_name), input.tool_input) : undefined;
  if (approval !== undefined) return JSON.stringify(approval);
  const { answer, queueRefused } = await guardAnswer(input, refusal, machine);
  // A registration the queue refused is already in the log, as job-refused, from main (job-queue.ts).
  // The `--jobs` entry never runs alone: the settings that carry it carry the plain entry too, which
  // hears every call it does (board-guard.ts), runs the same shared guards and refuses alike. So it
  // writes only its own guards' refusals, or every refusal of a Bash call was in the log twice, a few
  // milliseconds apart (2026-12-04).
  if (refusal !== null && !queueRefused && (!jobs || refusal.jobsOnly)) recordRefusal(input, refusal.kind, answer, machine);
  return answer;
}

// The refusal to print, or the registration the guard made itself in its place, and whether the queue
// refused that registration and recorded it. Not reaching the app, or main refusing before the queue, is
// recorded here. An edit in another worktree is refused naming the agent at work there, when one is.
async function guardAnswer(
  input: Record<string, unknown>, refusal: ReturnType<typeof guardRefusal>, machine: GuardMachine & JobRegistration & WorktreeHolder,
): Promise<{ answer: string; queueRefused: boolean }> {
  const plain = { answer: refusal === null ? '' : JSON.stringify(refusal.refused), queueRefused: false };
  if (refusal?.kind === 'worktree' && typeof input.cwd === 'string') {
    const named = await namedEditRefusal(String(input.tool_name), input.tool_input, input.cwd, machine.listWorktrees, machine.heldBy);
    return named === undefined ? plain : { answer: JSON.stringify(named), queueRefused: false };
  }
  const lone = refusal?.kind === 'heavy-run' ? loneHeavyRun(textField(input.tool_input, 'command').trim()) : null;
  if (lone === null || fromSubagent(input) || typeof input.cwd !== 'string') return plain;
  const reply = await machine.registerJob(lone, input.cwd);
  if (reply === null) return plain;
  if (reply.ok) return { answer: JSON.stringify(registeredRefusal(reply.output)), queueRefused: false };
  return { answer: JSON.stringify(unregisteredRefusal(lone, reply.output)), queueRefused: reply.recorded === true };
}

// The guard's own registration, sent as `job run` sends it, never starting the app.
async function registerJob(command: string, folder: string): Promise<SessionReply | null> {
  const words = jobRequestWords({ verb: 'run', command, wait: false }, folder);
  return words === null ? null : askNeverStarting(words, folder);
}

// The `board guard` program, which runBoardProgram (board-program.ts) hands the `guard` word to: the
// hook's input on stdin, the refusal, the notice or '' on stdout, exit 0.
export async function runGuardProgram(jobs: boolean, worker: boolean): Promise<number> {
  if (jobs) loadFeatureSwitches(process.env.DASHBOARD_PANE_PROJECT || null);
  const machine = {
    listProcesses: procProcesses, appFolders: [appUserDataFolder(), installedUserDataFolder()], exists: existsSync, listWorktrees: gitWorktrees,
    tooling: { claude: claudeFolder(process.env, os.homedir()), realPath: existingRealPath, linkTargets },
    cgroup: appCgroup, cgroupFile,
    kills: outOfMemoryKills,
    now: Date.now,
    registerJob,
    heldBy: async (worktree: string, folder: string) => {
      if (process.env.DASHBOARD_SOCKET === undefined) return null;
      const reply = await askNeverStarting(['held', worktree], folder);
      return reply.ok ? reply.output : null;
    },
    record(draft, folder, session) {
      recordFriction(appUserDataFolder(), { ...paneContext(process.env, folder ?? process.env.CLAUDE_PROJECT_DIR ?? process.cwd(), session), ...draft });
    },
  } satisfies Parameters<typeof hookAnswer>[3];
  process.stdout.write(await hookAnswer(readFileSync(0, 'utf8'), process.env.DASHBOARD_BOARD, process.argv[1], machine, process.env.CLAUDE_PROJECT_DIR, jobs, worker));
  return 0;
}
