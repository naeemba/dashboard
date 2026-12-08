// The PreToolUse hook that keeps agents off the board's files (board-decision-8): an Edit, Write or
// NotebookEdit of a card file, or a shell command that writes one (`shellWrites`: a redirect, `tee`,
// `sed -i`, an `mv` or `cp` over it, behind a `cd`, `time`, `xargs` or `find -exec` too), is refused
// with the command to use instead. What a hand edit costs is board-rule-1's: a card missing a field the
// app expects, repaired silently on the next read.
//
// One decision, run as `board guard` (guard-program.ts) from every settings file that names the hook,
// beside the running-app guard (workflow/running-app-guard.ts), which rides the same command and doors:
// a terminal worker's, a Claude screen's, and the user's own ~/.claude/settings.json
// (board-guard-install.ts).

import { FILE_FIELDS, hookRefusal, shellWrites, textField } from '../workflow/hook-answer';
import { JOB_RUN_TOOL } from '../workflow/job-wait-guard';

// What a hook's matcher has to let through for this to see every call it refuses.
const GUARDED_TOOLS = [...Object.keys(FILE_FIELDS), 'Bash'].join('|');

// The one command every door runs: the copy of the board program the app installs under ~/.claude
// (board-guard-install.ts). One string everywhere, so a session that has it from the user's
// settings.json and from the app's own settings runs it once: Claude Code drops identical commands.
export const GUARD_COMMAND = 'node "$HOME/.claude/dashboard/board.js" guard';

// The hook as a settings file names it: the user's settings.json, a terminal worker's --settings
// (dispatch.ts) and a Claude screen's (chat-sessions.ts), beside the user's own hooks.
export const GUARD_ENTRY = { matcher: GUARDED_TOOLS, hooks: [{ type: 'command' as const, command: GUARD_COMMAND }] };

// The entry of every session the app starts, only in the settings it gives them: the same guards, then
// the heavy-run guard (workflow/heavy-runs.ts), which sends a whole suite, build or typecheck to the
// job queue. A command of its own, so it is not merged with the user's entry: a session of your own,
// outside the app, has no pane to hear a job's result in, and runs its checks itself. The same entry
// hears a Bash call that failed, to tell an agent a kill at its pane's memory cap for what it was
// (workflow/killed-at-cap.ts): only the app's sessions run in a capped scope. Before a call it hears
// the job_run tool too, which a workflow subagent is refused (workflow/job-wait-guard.ts).
const JOBS_ENTRY = { matcher: 'Bash', hooks: [{ type: 'command' as const, command: `${GUARD_COMMAND} --jobs` }] };
const JOBS_BEFORE_ENTRY = { ...JOBS_ENTRY, matcher: `Bash|${JOB_RUN_TOOL}` };

// The same command tells a subagent the job queue as it starts (heavy-runs.ts's SUBAGENT_HEAVY_RUNS): no
// matcher, as SubagentStart's matches the agent's type.
const SUBAGENT_ENTRY = { hooks: JOBS_ENTRY.hooks };

export const BOARD_GUARD_HOOKS = { PreToolUse: [GUARD_ENTRY, JOBS_BEFORE_ENTRY], PostToolUseFailure: [JOBS_ENTRY], SubagentStart: [SUBAGENT_ENTRY] };

// A worker's: the same, its PreToolUse entry also refusing a write to the tooling every session shares
// (workflow/shared-tooling-guard.ts), so it hears the file tools too. Main and a session of your own
// keep BOARD_GUARD_HOOKS: changing that tooling is theirs.
const WORKER_ENTRY = { matcher: `${GUARDED_TOOLS}|${JOB_RUN_TOOL}`, hooks: [{ type: 'command' as const, command: `${GUARD_COMMAND} --jobs --worker` }] };
export const WORKER_GUARD_HOOKS = { ...BOARD_GUARD_HOOKS, PreToolUse: [GUARD_ENTRY, WORKER_ENTRY] };

// A card file, the columns file, the board folder itself, or the older board.json, at any depth and
// with either separator. `.dashboard/notes.md` and `.dashboard/CLAUDE.md` are not the board and stay
// editable.
const BOARD_TAIL = String.raw`\.dashboard[\\/]board(?:[\\/]|$|\.json(?![\w.]))`;
const BOARD_FILE = new RegExp(String.raw`(?:^|[\\/])` + BOARD_TAIL);

// A board file read (`cat`, `jq`, `git show`) or put back from git (`git checkout origin/main --
// .dashboard/`) is left alone: the first changes nothing and the second is how a merge conflict on the
// board is resolved. `cwd` is the folder the command runs in.
// ponytail: a `python -c` or an editor in a pane still gets through; the hook is a guard rail, not a
// sandbox.
export function writesBoard(toolName: string, toolInput: unknown, cwd: string): boolean {
  if (Object.hasOwn(FILE_FIELDS, toolName)) return BOARD_FILE.test(textField(toolInput, FILE_FIELDS[toolName]));
  return toolName === 'Bash' && shellWrites(textField(toolInput, 'command'), cwd).some((file) => BOARD_FILE.test(file));
}

// The refusal Claude reads, naming the command as the caller can run it: `$DASHBOARD_BOARD` in a pane
// the app opened, the program's own path outside one.
function boardGuardReason(boardCommand: string): string {
  return `The board's files are written only by the board command, so every card keeps the fields the app expects. `
    + `Run \`node "${boardCommand}"\` with no arguments for its usage: move, set, comment, add.`;
}

// The hook's answer, as the command prints it on stdout; undefined lets the call through.
export function boardGuard(toolName: string, toolInput: unknown, boardCommand: string, cwd: string) {
  return writesBoard(toolName, toolInput, cwd) ? hookRefusal(boardGuardReason(boardCommand)) : undefined;
}
