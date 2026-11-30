import { textField } from './hook-answer';
import { END_TURN, heavyPart, jobRunLine, onlyHeavyRuns, startsHeavyRun } from './heavy-runs';
import { sliceOf } from '../processes/scope';
import { capShown } from '../processes/out-of-memory';

// The PostToolUseFailure half of `board guard --jobs` (processes-decision-8): a Bash call that came
// back killed (exit 137) while the kernel killed a process in the agent's own scope for memory gets a
// notice beside its result, saying it hit the pane's cap and where the run belongs instead. Without it
// the agent reads a bare "Killed" and runs the same command again, into the same cap.

// What Claude Code's failure says of a call that ended on SIGKILL: 128 + 9.
const KILLED = /^Exit code 137\b/;

// How far before the call's start a kill still counts as the call's: the journal's time is the kill's,
// the call's duration excludes its hook time, and the clocks are the same machine's.
const START_SLACK_MS = 5_000;

// What the hook reads of the machine, passed in so a test can stand in for it: this process's cgroup
// line (/proc/self/cgroup), a cgroup's memory.max, and the kills the journal holds for a unit since then
// (out-of-memory.ts's outOfMemoryKills).
export type KilledMachine = {
  cgroup(): string;
  memoryMax(cgroupPath: string): string | null;
  kills(unit: string, sinceMs: number): Promise<number>;
  now(): number;
};

// The agent scope a hook runs in, read off its cgroup line (`0::/user.slice/…/agents.slice/agent-shop-2-k4f2.scope`):
// the hook is Claude's child, so this is the agent's scope. Null outside one of the app's agent scopes:
// an unscoped session, a shell's, every one off Linux.
export function agentScopeOf(cgroupLine: string): { unit: string; path: string } | null {
  const cgroupPath = /^0::(\/\S*)$/m.exec(cgroupLine)?.[1];
  const unit = cgroupPath?.split('/').at(-1);
  return cgroupPath === undefined || unit === undefined || sliceOf(unit) !== 'agents.slice' ? null : { unit, path: cgroupPath };
}

// What the agent reads beside its killed call. A run the job queue takes is named as job run takes it;
// any other is told what the queue takes and what else holds less, since job run refuses it as written.
export function killedNotice(command: string, cap: string | null): string {
  const killed = `Killed for memory: the kernel killed a process in this pane's scope at its ${cap === null ? 'memory' : cap} cap`
    + ' while this ran (exit 137). A pane is boxed for light work, so the same command here is killed again.';
  const heavy = heavyPart(command);
  if (startsHeavyRun(command) && onlyHeavyRuns(heavy)) return `${killed} Register it with ${jobRunLine(heavy)}, ${END_TURN}`;
  return `${killed} If it runs a whole suite, build, typecheck or lint, or a script that wraps one (\`verify\`, \`ci\`), register`
    + ` that run with ${jobRunLine('<command>')}, ${END_TURN} Otherwise make it hold less: one test file, a smaller input.`;
}

// The hook's answer on stdout for a PostToolUseFailure input, '' for a call it has nothing to add to: not
// Bash, not killed, outside an agent scope, or killed by something other than the kernel's memory cap.
export async function killedAnswer(input: Record<string, unknown>, machine: KilledMachine): Promise<string> {
  if (input.tool_name !== 'Bash' || typeof input.error !== 'string' || !KILLED.test(input.error)) return '';
  const scope = agentScopeOf(machine.cgroup());
  if (scope === null) return '';
  const duration = typeof input.duration_ms === 'number' ? input.duration_ms : 0;
  if (await machine.kills(scope.unit, machine.now() - duration - START_SLACK_MS) === 0) return '';
  const additionalContext = killedNotice(textField(input.tool_input, 'command').trim(), capShown(machine.memoryMax(scope.path)));
  return JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUseFailure', additionalContext } });
}
