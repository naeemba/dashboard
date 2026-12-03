import { appendFileSync, readFileSync, renameSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';
import type { WorktreeEntry } from '../../shared/app/bridge';
import { logFileNames, needsRotation } from '../../shared/app/log-entry';
import {
  eventLevel, FRICTION_FILE, FRICTION_FILE_COUNT, FRICTION_FILE_LIMIT, parseFrictionLine,
  type FrictionContext, type FrictionDraft, type FrictionEntry,
} from '../../shared/friction/friction-entry';
import { parseWorktrees } from '../ship/worktree-store';
import { orMissing } from '../app/missing-file';
import { isInside } from '../panes/shell-directory';

// The friction log on disk (docs/friction): one JSON line an entry, in the app's userData folder,
// FRICTION_FILE_COUNT files of FRICTION_FILE_LIMIT. recordFriction is the one writer, called where each
// refusal or failure is decided: the guard in the hook's process, the job queue, the pane pool and the
// memory sweep in main, `dashboard feedback` in the agent's. Never the agent's own hand.

const files = (userData: string) => logFileNames(path.join(userData, FRICTION_FILE), FRICTION_FILE_COUNT);

const sizeOf = (file: string): number => orMissing(() => statSync(file).size) ?? 0;

// The worktree a folder is in, of those the app made for a card (worktrees.json), so every entry from
// a card's worktree names the card whoever wrote it. Read here rather than by readWorktrees, which sets
// a damaged file aside: the hook is no writer of the app's records.
function worktreeOf(userData: string, folder: string): WorktreeEntry | undefined {
  try {
    const text = orMissing(() => readFileSync(path.join(userData, 'worktrees.json'), 'utf8'));
    return text === null ? undefined : parseWorktrees(JSON.parse(text)).find((entry) => isInside(folder, entry.worktreePath));
  } catch {
    return undefined;
  }
}

// The draft with its card and branch from the worktree records, then appended. Appends from several
// processes land whole (O_APPEND, a line far under a page). A write that fails costs the entry and
// nothing else: recording friction is never a reason for the thing recorded to fail. Answers whether
// it was written, for the one caller that tells somebody: `dashboard feedback`.
// ponytail: two processes rotating at once can drop the older file early; a lock if that is ever seen.
export function recordFriction(userData: string, draft: FrictionDraft, now: Date = new Date()): boolean {
  try {
    const worktree = draft.folder === undefined || draft.card !== undefined ? undefined : worktreeOf(userData, draft.folder);
    const entry: FrictionEntry = {
      time: now.toISOString(),
      ...(worktree === undefined ? {} : { card: worktree.cardId, cardTitle: worktree.title, branch: worktree.branch, project: worktree.projectPath }),
      ...draft,
      level: draft.kind === 'feedback' ? draft.level : eventLevel(draft.kind),
    };
    const line = `${JSON.stringify(entry)}\n`;
    const names = files(userData);
    const size = sizeOf(names[0]);
    if (needsRotation(size, Buffer.byteLength(line), FRICTION_FILE_LIMIT)) {
      rmSync(names[names.length - 1], { force: true });
      for (let index = names.length - 2; index >= 0; index--) orMissing(() => renameSync(names[index], names[index + 1]));
    }
    // Half a line a killed writer left is ended first, so it costs only itself, not this entry too.
    else if (size > 0 && !readFileSync(names[0], 'utf8').endsWith('\n')) appendFileSync(names[0], '\n');
    appendFileSync(names[0], line);
    return true;
  } catch (error: unknown) {
    console.error('friction entry not written:', error);
    return false;
  }
}

// Every entry still kept, oldest first. Half a line a crash left costs that line.
export function readFriction(userData: string): FrictionEntry[] {
  return files(userData).reverse().flatMap((file) => (orMissing(() => readFileSync(file, 'utf8')) ?? '').split('\n'))
    .flatMap((line) => parseFrictionLine(line) ?? []);
}

// Where a call in a pane is, from its environment: the pane and project the app gave it, the folder it
// ran in and its Claude session. A shell outside the app's panes has only the folder.
export function paneContext(environment: NodeJS.ProcessEnv, folder: string, session?: string): FrictionContext {
  const context: FrictionContext = { folder, project: environment.DASHBOARD_PANE_PROJECT ?? folder };
  if (environment.DASHBOARD_PANE) context.pane = environment.DASHBOARD_PANE;
  const sessionId = session ?? environment.CLAUDE_CODE_SESSION_ID;
  if (sessionId) context.session = sessionId;
  return context;
}
