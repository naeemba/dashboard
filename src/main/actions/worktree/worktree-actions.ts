import { randomUUID } from 'node:crypto';
import { homedir } from 'node:os';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import type { Refused, WorktreeEntry, WorktreeRemoval } from '../../../shared/app/bridge';
import { git, runProgram } from '../../app/git';
import { baseBranch } from '../../app/base-branch';
import { boardNotOnOrigin } from '../../ship/board-on-origin';
import { startLeftoverSweep } from '../../ship/leftover-sweep';
import { bind, isRefused, type BoundAction } from '../action';
import { INSTALL_TIMEOUT_MS, worktreeMake, type MadeWorktree, type ShipWorktree, type ShipWorktreeRequest } from './make';
import { worktreeRemove, type WorktreeRemovePorts } from './remove';
import { worktreeSweep, type WorktreeSweepPorts } from './sweep';
import { worktreeChecks } from '../../workers/finished-work';
import { markThrowaway, throwawaysOf } from '../../workers/throwaway-marker';
import { projectWorktreesRoot, readProjectsFile, worktreeSetupFor } from '../../projects/projects-file';
import { readText } from '../../app/missing-file';
import { realPath } from '../../app/real-path';

// Main's wiring for the worktree actions, and each door's call into them as its port takes it. Out of
// main.ts, which is over its 600-line ceiling. Every decision is in make.ts and remove.ts; a refusal here
// is only ever an input the app wrote itself and could not read, so a make throws it as a failure. Main
// hands over the keeper's removal, the project's git queue and the log.
async function made(result: Promise<MadeWorktree | Refused>): Promise<MadeWorktree> {
  const answer = await result;
  if (isRefused(answer)) throw new Error(answer.refused);
  return answer;
}

async function removed(result: Promise<WorktreeRemoval | Refused>): Promise<WorktreeRemoval> {
  const answer = await result;
  return isRefused(answer) ? { ok: false, message: answer.refused, dirty: [] } : answer;
}

// The install runs on the login shell's PATH as every program from main does (git.ts's runProgramsOn):
// the app's own lacks pnpm under PNPM_HOME and Homebrew's npm when it was started from a launcher. A
// worktreeSetup reads the project's own folder as DASHBOARD_PROJECT_PATH, to share what is there.
async function install(program: string, programArguments: string[], cwd: string, projectPath: string): Promise<string> {
  return runProgram(program, programArguments, cwd, { timeout: INSTALL_TIMEOUT_MS, environment: { DASHBOARD_PROJECT_PATH: projectPath } });
}

export function worktreeActions(main: Omit<WorktreeRemovePorts, 'boardNotOnOrigin'>) {
  const make = bind(worktreeMake, {
    git, baseBranch, newId: randomUUID, queue: main.queue, exists: existsSync, log: main.log, install, pause,
    setup: (projectPath) => worktreeSetupFor(() => readProjectsFile().text, projectPath, homedir(), realPath),
    platform: process.platform,
    worktreesRoot: projectWorktreesRoot,
    readText,
    writeText: (path, text) => {
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, text);
    },
  });
  const remove: BoundAction<WorktreeRemoval & { output: string }> = bind(worktreeRemove, {
    ...main, boardNotOnOrigin: (worktreePath) => boardNotOnOrigin(runProgram, worktreePath, undefined, false),
  });
  // What a throwaway's worker is asked before it is let go of, and what letting go of it takes
  // (throwaway.ts), as the session command's ports and the sweep's take them.
  const throwawayPorts = {
    ...worktreeChecks(runProgram),
    exists: existsSync,
    prune: async (projectPath: string) => { await git(['worktree', 'prune'], projectPath); },
    // Once unfinishedWork has said there is nothing in it to lose. A refusal is a failure, which
    // letGoAndSay reports: in the release's answer, or as a kept line in the log.
    async removeWorktree(worktreePath: string, projectPath: string): Promise<void> {
      const removal = await removed(remove.call({ worktreePath, projectPath, from: 'throwaway' }));
      if (!removal.ok) throw new Error(removal.message || `${worktreePath} has changes`);
    },
    markThrowaway,
  };
  return {
    throwawayPorts,
    // The launch's, once its panes are back.
    sweep: (ports: Pick<WorktreeSweepPorts, 'projects' | 'hold'>) => bind(worktreeSweep, { ...throwawayPorts, throwawaysOf, log: main.log, ...ports }),
    remove,
    // The leftover sweep's timers (leftover-sweep.ts), started by main with the removal made here.
    startLeftoverSweep: (sweep: Omit<Parameters<typeof startLeftoverSweep>[0], 'remove'>) => startLeftoverSweep({ remove, ...sweep }),
    // card.ship's, with the project's queue held and the base fetched.
    makeForShip: (request: ShipWorktreeRequest): Promise<ShipWorktree> => made(make.call({ kind: 'card', ...request })),
    // `pane run --worktree`'s.
    makeThrowaway: (projectPath: string, title: string, from?: string) => made(make.call({ kind: 'throwaway', projectPath, title, from })),
    // card.review's, with the queue held: the branch checked out again, and the old folder removed.
    makeAgain: ({ projectPath, worktreePath, branch }: WorktreeEntry) => made(make.call({ kind: 'again', projectPath, worktreePath, branch })),
    removeForReview: (worktreePath: string) => removed(remove.call({ worktreePath, from: 'review' })),
  };
}
