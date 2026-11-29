import { boardGuard } from '../board/board-guard';
import { runningAppGuard, runningProcess, type RunningProcess } from './running-app-guard';
import { packageManagerGuard } from './package-manager-guard';
import { testRunGuard, type TestRunMachine } from './test-run-guard';
import { worktreeGuard, type WorktreeList } from './worktree-guard';
import { claimFile, waitForHeavyRuns, type HeavyRunMachine } from './heavy-run-wait';
import { sleep } from '../command/sleep';
import { gitNow } from '../app/git';
import { parseEveryWorktree } from '../../shared/ship/git-worktrees';
import { existsSync, readdirSync, readFileSync, readlinkSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// `board guard`, a PreToolUse hook: the board guard (board-guard.ts), the running-app guard
// (running-app-guard.ts), the package-manager guard (package-manager-guard.ts), which reads the
// lockfiles of the session's folder, the hook input's `cwd`, the test-run guard (test-run-guard.ts),
// then the worktree guard (worktree-guard.ts). The hook's input in, the refusal to print or ''. The
// board's refusal names the command the way the caller can run it, `$DASHBOARD_BOARD` in a pane the
// app opened (`boardVariable` set) and this program's own path outside one. `startFolder` is the
// session's (`CLAUDE_PROJECT_DIR`), the hook's `cwd` when unset.

// What the guards read of the machine, passed in so a test can stand in for it.
export type GuardMachine = TestRunMachine & { listWorktrees: WorktreeList };

// `heavyRuns` is the pane's entry, `board guard --wait`: a call let through then waits its turn for a
// heavy run (heavy-run-wait.ts).
export function guardAnswer(
  inputText: string, boardVariable: string | undefined, programPath: string, machine: GuardMachine, startFolder: string | undefined,
  heavyRuns?: HeavyRunMachine,
): string {
  const input = JSON.parse(inputText) as { tool_name?: unknown; tool_input?: unknown; cwd?: unknown; tool_use_id?: unknown };
  const toolName = String(input.tool_name);
  const command = boardVariable === undefined ? programPath : '$DASHBOARD_BOARD';
  const folder = typeof input.cwd === 'string' ? input.cwd : undefined;
  const refused = boardGuard(toolName, input.tool_input, command)
    ?? runningAppGuard(toolName, input.tool_input, machine.listProcesses)
    ?? packageManagerGuard(toolName, input.tool_input, folder, machine.exists)
    ?? testRunGuard(toolName, input.tool_input, folder, machine)
    ?? worktreeGuard(toolName, input.tool_input, folder ?? '', machine.listWorktrees, startFolder);
  if (refused !== undefined) return JSON.stringify(refused);
  return heavyRuns === undefined ? '' : waitForHeavyRuns(toolName, input.tool_input, String(input.tool_use_id), heavyRuns);
}

// Every process /proc shows, or null where there is no /proc (a mac). Read only when a command could
// kill something or runs tests, and a process that ends while it is read is left out.
// ponytail: a mac has no /proc, so there a kill is judged by the names it carries.
function procProcesses(): RunningProcess[] | null {
  let pids: string[];
  try {
    pids = readdirSync('/proc').filter((name) => /^\d+$/.test(name));
  } catch {
    return null;
  }
  return pids.flatMap((pid) => {
    try {
      const argv = readFileSync(`/proc/${pid}/cmdline`, 'utf8').split('\0').filter(Boolean);
      return [runningProcess(Number(pid), readFileSync(`/proc/${pid}/comm`, 'utf8').trim(), argv)];
    } catch {
      return [];
    }
  });
}

// The terminal a process reads its input from, or null for none or where /proc hides it.
function terminal(pid: number): string | null {
  try {
    const input = readlinkSync(`/proc/${pid}/fd/0`);
    return /^\/dev\/(?:pts\/|tty)/.test(input) ? input : null;
  } catch {
    return null;
  }
}

// The folder a process works in, or null where /proc hides it (another user's process).
function workingFolder(pid: number): string | null {
  try {
    return readlinkSync(`/proc/${pid}/cwd`);
  } catch {
    return null;
  }
}

// Every worktree of the repository `folder` is in, as git lists them, or null outside one.
function gitWorktrees(folder: string): string[] | null {
  try {
    return parseEveryWorktree(gitNow(['worktree', 'list', '--porcelain'], folder), folder).map((worktree) => worktree.worktreePath);
  } catch {
    return null;
  }
}

// The `board guard` program, which runBoardProgram (board-program.ts) hands the `guard` word to: the
// hook's input on stdin, the refusal or '' on stdout, exit 0.
export function runGuardProgram(wait: boolean): number {
  const machine = { listProcesses: procProcesses, workingFolder, exists: existsSync, listWorktrees: gitWorktrees };
  const heavyRuns = wait ? { listProcesses: procProcesses, claim: claimFile(path.join(os.homedir(), '.cache', 'dashboard', 'heavy-run.claim')), now: Date.now, sleep, terminal } : undefined;
  process.stdout.write(guardAnswer(readFileSync(0, 'utf8'), process.env.DASHBOARD_BOARD, process.argv[1], machine, process.env.CLAUDE_PROJECT_DIR, heavyRuns));
  return 0;
}
