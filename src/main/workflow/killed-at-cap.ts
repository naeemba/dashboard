import { fromSubagent, registerLine } from './heavy-runs';
import { AGENTS_SLICE, sliceOf } from '../processes/scope';
import { capShown, killCounts } from '../processes/out-of-memory';

// The PostToolUseFailure half of `board guard --jobs` (processes-decision-8): a Bash call that came
// back killed (exit 137) while the kernel killed a process in the agent's own scope for memory gets a
// notice beside its result, saying whether it hit the pane's cap and where the run belongs instead. Without it
// the agent reads a bare "Killed" and runs the same command again, into the same cap.

// What Claude Code's failure says of a call that ended on SIGKILL: 128 + 9.
const KILLED = /^Exit code 137\b/;

// How far before the call's start a kill still counts as the call's: the journal's time is the kill's,
// the call's duration excludes its hook time, and the clocks are the same machine's.
const START_SLACK_MS = 5_000;

// What the hook reads of the machine, passed in so a test can stand in for it: this process's cgroup
// line (/proc/self/cgroup), one of a cgroup folder's files (out-of-memory.ts's cgroupFile), and the
// kills the journal holds for a unit since then (outOfMemoryKills).
export type KilledMachine = {
  cgroup(): string;
  cgroupFile(folder: string, file: string): Promise<string | null>;
  kills(unit: string, sinceMs: number): Promise<number>;
  now(): number;
};

// The agent scope a hook runs in, read off its cgroup line (`0::/user.slice/…/agents.slice/agent-shop-2-k4f2.scope`):
// the hook is Claude's child, so this is the agent's scope. Null outside one of the app's agent scopes:
// an unscoped session, a shell's, every one off Linux.
export function agentScopeOf(cgroupLine: string): { unit: string; path: string } | null {
  const cgroupPath = /^0::(\/\S*)$/m.exec(cgroupLine)?.[1];
  const unit = cgroupPath?.split('/').at(-1);
  return cgroupPath === undefined || unit === undefined || sliceOf(unit) !== AGENTS_SLICE ? null : { unit, path: cgroupPath };
}

// What the agent reads beside its killed call: at the pane's `cap`, under it when every agent together
// filled the agents slice, or, where the scope's memory.events could not be read, neither. With
// `queue` on, the guard refuses a run it knows is heavy before it starts, so a call killed here is one
// it let through; off, it lets heavy runs go too, and a killed build is what lands here.
function killedNotice(where: { cap: string } | 'under' | 'unknown', subagent: boolean, queue: boolean): string {
  const ran = 'Killed for memory: the kernel killed a process in this pane\'s scope';
  const killed = where === 'unknown'
    ? `${ran} while this ran (exit 137).`
    : where === 'under'
      ? `${ran} while this ran (exit 137), with the pane under its own cap: the agents together filled the memory they share,`
        + ' so the same command may pass once others finish.'
      : `${ran} at its ${where.cap} cap while this ran (exit 137). A pane is boxed for light work, so the same command here is killed again.`;
  if (!queue) return `${killed} Make it hold less: one test file, a smaller input.`;
  return `${killed} If it runs a whole suite, build, typecheck or lint, or a script that wraps one (\`verify\`, \`ci\`), register`
    + ` that run with ${registerLine('<command>', subagent)} Otherwise make it hold less: one test file, a smaller input.`;
}

// The hook's answer on stdout for a PostToolUseFailure input, '' for a call it has nothing to add to: not
// Bash, not killed, outside an agent scope, or killed by something other than the kernel's memory cap.
// `queue` off, the notice names no job queue: `job run` is refused then.
export async function killedAnswer(input: Record<string, unknown>, machine: KilledMachine, queue: boolean): Promise<string> {
  if (input.tool_name !== 'Bash' || typeof input.error !== 'string' || !KILLED.test(input.error)) return '';
  const scope = agentScopeOf(machine.cgroup());
  if (scope === null) return '';
  const duration = typeof input.duration_ms === 'number' ? input.duration_ms : 0;
  if (await machine.kills(scope.unit, machine.now() - duration - START_SLACK_MS) === 0) return '';
  const folder = `/sys/fs/cgroup${scope.path}`;
  // The scope's `oom` counts only its own memory.max being reached, over its whole life.
  // ponytail: a slice-full kill after an earlier one at the cap still reads as the cap's; a count kept
  // from before the call would tell them apart.
  const [memoryMax, events] = await Promise.all([machine.cgroupFile(folder, 'memory.max'), machine.cgroupFile(folder, 'memory.events')]);
  const counts = killCounts(events);
  const additionalContext = killedNotice(counts === null ? 'unknown' : counts.atCap > 0 ? { cap: capShown(memoryMax) ?? 'memory' } : 'under', fromSubagent(input), queue);
  return JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUseFailure', additionalContext } });
}
