// The PreToolUse hook that keeps an agent inside its own worktree (workflow-decision-10). It refuses a
// `git worktree remove` of the folder the session runs in, which kills the session's own shell and
// leaves its pane in a folder that is gone, and an Edit, Write or NotebookEdit of a file in another
// worktree of the same repository, which writes over the work of whoever is in that one.
//
// It runs inside `board guard` (guard-program.ts), beside the board guard and the running-app guard,
// so it reaches every door they do.
// ponytail: it reads the command's text. A `cd` is followed when it comes earlier in the same command
// or carried over into the hook's `cwd`, `$PWD` and `~` are the only expansions read, and a link to a worktree is not resolved;
// matching more means running the shell, and this is a guard rail.

import path from 'node:path';
import { commandsRun, FILE_FIELDS, hookRefusal, invocation, resolveWord, textField } from './hook-answer';
import { isInside } from '../panes/shell-directory';

// Every worktree of the repository `folder` is in, the main checkout included, or null outside one.
export type WorktreeList = (folder: string) => readonly string[] | null;

const REMOVE_REASON = 'This session runs in that worktree, and removing it kills this shell and leaves the pane '
  + "in a folder that is gone. Leave it: the app removes a card's worktree once the card is done, and the "
  + "user removes any other from the app's worktree list.";

const EDIT_REASON = 'That file is in another worktree of this repository, where another branch, and often another '
  + 'agent, is at work. Change files only in the worktree this session runs in.';

// Whether a `git … worktree remove` in `command` names a folder holding where it runs (`cwd`, then the
// `cd` before it), where the session's shell is left (`shell`, as commandsRun reads both), or
// `startFolder`, the folder the session started in, where its shell goes back to. The target is read
// from where it runs and its `git -C`.
export function removesOwnWorktree(command: string, cwd: string, startFolder = cwd): boolean {
  return commandsRun(command, cwd).some(({ part, folder, shell }) => removes(part, folder, shell, startFolder));
}

function removes(part: string, base: string, shell: string, startFolder: string): boolean {
  const words = invocation(part, 'git')?.words ?? [];
  // git's own flags, then its subcommand; `-C` and `-c` take a value.
  let from = base;
  let index = 0;
  for (; words[index]?.startsWith('-'); index += 1) {
    if (words[index] === '-C') from = resolveWord(words[index + 1] ?? '', from);
    if (words[index] === '-C' || words[index] === '-c') index += 1;
  }
  if (words[index] !== 'worktree' || words[index + 1] !== 'remove') return false;
  const target = words.slice(index + 2).find((word) => !word.startsWith('-'));
  if (target === undefined) return false;
  const removed = resolveWord(target, from);
  return [base, shell, startFolder].some((folder) => isInside(folder, removed));
}

// The worktree `file` is in: the deepest one holding it, so a worktree nested in the checkout
// (`.claude/worktrees/x`) is its own and not the checkout's.
const worktreeOf = (file: string, worktrees: readonly string[]) => worktrees
  .filter((worktree) => isInside(file, worktree))
  .reduce<string | undefined>((deepest, worktree) => (deepest === undefined || worktree.length > deepest.length ? worktree : deepest), undefined);

// The other worktree `file` is in, or undefined for one in the session's own or outside the repository.
function otherWorktree(file: string, cwd: string, worktrees: readonly string[]): string | undefined {
  const own = worktreeOf(cwd, worktrees);
  const target = worktreeOf(path.resolve(cwd, file), worktrees);
  return own !== undefined && own !== target ? target : undefined;
}

export function editsOtherWorktree(file: string, cwd: string, worktrees: readonly string[]): boolean {
  return otherWorktree(file, cwd, worktrees) !== undefined;
}

// The other worktree a file tool's call writes in, listing the worktrees only for a file tool, so a
// Bash call runs no git.
function editedWorktree(toolName: string, toolInput: unknown, cwd: string, listWorktrees: WorktreeList): string | undefined {
  if (cwd === '' || !Object.hasOwn(FILE_FIELDS, toolName)) return undefined;
  const file = textField(toolInput, FILE_FIELDS[toolName]);
  const worktrees = file === '' ? null : listWorktrees(cwd);
  return worktrees === null ? undefined : otherWorktree(file, cwd, worktrees);
}

// The hook's answer, as `board guard` prints it on stdout; undefined lets the call through.
export function worktreeGuard(toolName: string, toolInput: unknown, cwd: string, listWorktrees: WorktreeList, startFolder: string | undefined) {
  if (cwd === '') return undefined;
  if (toolName === 'Bash') {
    return removesOwnWorktree(textField(toolInput, 'command'), cwd, startFolder ?? cwd) ? hookRefusal(REMOVE_REASON) : undefined;
  }
  return editedWorktree(toolName, toolInput, cwd, listWorktrees) === undefined ? undefined : hookRefusal(EDIT_REASON);
}

// The edit refusal saying which agent is at work in that worktree, so the change goes to it rather
// than the session retrying the edit (a main told yes to a one-line change on a worker's pull request,
// 2026-12-07); undefined when it is no edit refusal or no agent is at work there. `heldBy` is `pane
// held` asked of the app: the holding pane's id (worktreeHeld), '' for none and null when it could not
// be asked. Worded here for an idle holder too, never `pane release`: releasing it loses its context
// and the edit is refused all the same.
export async function namedEditRefusal(
  toolName: string, toolInput: unknown, cwd: string, listWorktrees: WorktreeList, heldBy: (worktree: string, folder: string) => Promise<string | null>,
) {
  const edited = editedWorktree(toolName, toolInput, cwd, listWorktrees);
  const held = edited === undefined ? null : await heldBy(edited, cwd);
  return held === null || held === '' ? undefined
    : hookRefusal(`${EDIT_REASON} ${held} holds that worktree: hand it the change with pane send ${held} (pane_send) instead.`);
}
