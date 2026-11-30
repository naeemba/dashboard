import { boardGuard } from '../board/board-guard';
import { runningAppGuard, type ProcessList } from './running-app-guard';
import { procProcesses } from '../processes/process-table';
import { packageManagerGuard } from './package-manager-guard';
import { worktreeGuard, type WorktreeList } from './worktree-guard';
import { heavyRunGuard } from './heavy-runs';
import { gitNow } from '../app/git';
import { parseEveryWorktree } from '../../shared/ship/git-worktrees';
import { existsSync, readFileSync } from 'node:fs';
import { killedAnswer, type KilledMachine } from './killed-at-cap';
import { outOfMemoryKills } from '../processes/out-of-memory';
import { appCgroup } from '../processes/launch-scopes';

// `board guard`, a PreToolUse hook and, as `--jobs`, a PostToolUseFailure one too (killed-at-cap.ts):
// the board guard (board-guard.ts), the running-app guard
// (running-app-guard.ts), the package-manager guard (package-manager-guard.ts), which reads the
// lockfiles of the session's folder, the hook input's `cwd`, the worktree guard (worktree-guard.ts),
// then, in a session the app started, the heavy-run guard (heavy-runs.ts). The hook's input in, the
// refusal to print or ''. The
// board's refusal names the command the way the caller can run it, `$DASHBOARD_BOARD` in a pane the
// app opened (`boardVariable` set) and this program's own path outside one. `startFolder` is the
// session's (`CLAUDE_PROJECT_DIR`), the hook's `cwd` when unset.

// What the guards read of the machine, passed in so a test can stand in for it.
export type GuardMachine = { listProcesses: ProcessList; exists: (path: string) => boolean; listWorktrees: WorktreeList };

// `jobs` is the entry of the sessions the app starts, `board guard --jobs`: a heavy run is refused
// there too, sent to the job queue (heavy-runs.ts).
export function guardAnswer(
  inputText: string, boardVariable: string | undefined, programPath: string, machine: GuardMachine, startFolder: string | undefined,
  jobs = false,
): string {
  const input = JSON.parse(inputText) as { tool_name?: unknown; tool_input?: unknown; cwd?: unknown };
  const toolName = String(input.tool_name);
  const command = boardVariable === undefined ? programPath : '$DASHBOARD_BOARD';
  const folder = typeof input.cwd === 'string' ? input.cwd : undefined;
  const refused = boardGuard(toolName, input.tool_input, command)
    ?? runningAppGuard(toolName, input.tool_input, machine.listProcesses)
    ?? packageManagerGuard(toolName, input.tool_input, folder, machine.exists)
    ?? worktreeGuard(toolName, input.tool_input, folder ?? '', machine.listWorktrees, startFolder)
    ?? (jobs ? heavyRunGuard(toolName, input.tool_input) : undefined);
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

// What the program prints for a hook's input: a failed call's notice (only the `--jobs` entry is
// registered for failures, in the sessions the app starts), every other event the guards' refusal.
export async function hookAnswer(
  inputText: string, boardVariable: string | undefined, programPath: string, machine: GuardMachine & KilledMachine, startFolder: string | undefined,
  jobs: boolean,
): Promise<string> {
  const input = JSON.parse(inputText) as Record<string, unknown>;
  if (input.hook_event_name === 'PostToolUseFailure') return jobs ? killedAnswer(input, machine) : '';
  return guardAnswer(inputText, boardVariable, programPath, machine, startFolder, jobs);
}

function memoryMax(cgroupPath: string): string | null {
  try {
    return readFileSync(`/sys/fs/cgroup${cgroupPath}/memory.max`, 'utf8').trim();
  } catch {
    return null;
  }
}

// The `board guard` program, which runBoardProgram (board-program.ts) hands the `guard` word to: the
// hook's input on stdin, the refusal, the notice or '' on stdout, exit 0.
export async function runGuardProgram(jobs: boolean): Promise<number> {
  const machine = {
    listProcesses: procProcesses, exists: existsSync, listWorktrees: gitWorktrees,
    cgroup: appCgroup, memoryMax,
    kills: outOfMemoryKills,
    now: Date.now,
  };
  process.stdout.write(await hookAnswer(readFileSync(0, 'utf8'), process.env.DASHBOARD_BOARD, process.argv[1], machine, process.env.CLAUDE_PROJECT_DIR, jobs));
  return 0;
}
