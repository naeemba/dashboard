import { boardGuard } from '../board/board-guard';
import { runningAppGuard, type ProcessList } from './running-app-guard';
import { procProcesses } from '../processes/process-table';
import { packageManagerGuard } from './package-manager-guard';
import { worktreeGuard, type WorktreeList } from './worktree-guard';
import { heavyRunGuard } from './heavy-runs';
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

// `board guard`, a PreToolUse hook and, as `--jobs`, a PostToolUseFailure one too (killed-at-cap.ts):
// the board guard (board-guard.ts), the running-app guard
// (running-app-guard.ts), the package-manager guard (package-manager-guard.ts), which reads the
// lockfiles of the session's folder, the hook input's `cwd`, the worktree guard (worktree-guard.ts),
// then, in a session the app started, the heavy-run guard (heavy-runs.ts), and in a worker the
// shared-tooling guard (shared-tooling-guard.ts). The hook's input in, the
// refusal to print or ''. The
// board's refusal names the command the way the caller can run it, `$DASHBOARD_BOARD` in a pane the
// app opened (`boardVariable` set) and this program's own path outside one. `startFolder` is the
// session's (`CLAUDE_PROJECT_DIR`), the hook's `cwd` when unset.

// What the guards read of the machine, passed in so a test can stand in for it.
export type GuardMachine = {
  listProcesses: ProcessList; exists: (path: string) => boolean; listWorktrees: WorktreeList;
  tooling: Omit<ToolingDisk, 'ownFolders'>;
};

// `jobs` is the entry of the sessions the app starts, `board guard --jobs`: a heavy run is refused
// there too, sent to the job queue (heavy-runs.ts). `worker` is a worker's, `board guard --jobs
// --worker`: a write to the tooling every session shares is refused there (shared-tooling-guard.ts).
export function guardAnswer(
  inputText: string, boardVariable: string | undefined, programPath: string, machine: GuardMachine, startFolder: string | undefined,
  jobs = false, worker = false,
): string {
  const input = JSON.parse(inputText) as { tool_name?: unknown; tool_input?: unknown; cwd?: unknown; agent_id?: unknown };
  const toolName = String(input.tool_name);
  const command = boardVariable === undefined ? programPath : '$DASHBOARD_BOARD';
  const folder = typeof input.cwd === 'string' ? input.cwd : undefined;
  const refused = boardGuard(toolName, input.tool_input, command, folder ?? startFolder ?? '')
    ?? runningAppGuard(toolName, input.tool_input, machine.listProcesses)
    ?? packageManagerGuard(toolName, input.tool_input, folder, machine.exists)
    ?? worktreeGuard(toolName, input.tool_input, folder ?? '', machine.listWorktrees, startFolder)
    ?? (jobs ? heavyRunGuard(toolName, input.tool_input, typeof input.agent_id === 'string') : undefined)
    ?? (worker ? sharedToolingGuard(toolName, input.tool_input, folder ?? startFolder ?? '', toolingDisk(machine, startFolder ?? folder)) : undefined);
  return refused === undefined ? '' : JSON.stringify(refused);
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

// What the program prints for a hook's input: a failed call's notice (only the `--jobs` entry is
// registered for failures, in the sessions the app starts), every other event the guards' refusal.
export async function hookAnswer(
  inputText: string, boardVariable: string | undefined, programPath: string, machine: GuardMachine & KilledMachine, startFolder: string | undefined,
  jobs: boolean, worker: boolean,
): Promise<string> {
  const input = JSON.parse(inputText) as Record<string, unknown>;
  if (input.hook_event_name === 'PostToolUseFailure') return jobs ? killedAnswer(input, machine) : '';
  return guardAnswer(inputText, boardVariable, programPath, machine, startFolder, jobs, worker);
}

// The `board guard` program, which runBoardProgram (board-program.ts) hands the `guard` word to: the
// hook's input on stdin, the refusal, the notice or '' on stdout, exit 0.
export async function runGuardProgram(jobs: boolean, worker: boolean): Promise<number> {
  const machine = {
    listProcesses: procProcesses, exists: existsSync, listWorktrees: gitWorktrees,
    tooling: { claude: claudeFolder(process.env, os.homedir()), realPath: existingRealPath, linkTargets },
    cgroup: appCgroup, cgroupFile,
    kills: outOfMemoryKills,
    now: Date.now,
  };
  process.stdout.write(await hookAnswer(readFileSync(0, 'utf8'), process.env.DASHBOARD_BOARD, process.argv[1], machine, process.env.CLAUDE_PROJECT_DIR, jobs, worker));
  return 0;
}
