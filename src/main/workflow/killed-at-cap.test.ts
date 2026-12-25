import { describe, expect, it } from 'vitest';
import { agentScopeOf, killedAnswer, type KilledMachine } from './killed-at-cap';

const SCOPE = '/user.slice/user-1000.slice/user@1000.service/agents.slice/agent-shop-2-k4f2.scope';

const CAP = String(4 * 2 ** 30);

// A scope's memory.events with its own cap reached `atCap` times.
const events = (atCap: number) => `low 0\nhigh 0\nmax ${atCap}\noom ${atCap}\noom_kill 1\noom_group_kill 0`;

// A machine whose hook runs in an agent's scope capped at 4G whose memory.events reads `memoryEvents`
// (null for a file it cannot read), with `kills` kills in the journal since the time asked, and
// the time it was asked from.
function machine(kills: number, cgroup = `0::${SCOPE}\n`, memoryEvents: string | null = events(1)) {
  const asked: number[] = [];
  const files: Record<string, string | null> = { 'memory.max': CAP, 'memory.events': memoryEvents };
  const reading: KilledMachine = {
    cgroup: () => cgroup,
    cgroupFile: async (folder, file) => (folder === `/sys/fs/cgroup${SCOPE}` ? files[file] ?? null : null),
    kills: async (unit, sinceMs) => { asked.push(sinceMs); return unit === 'agent-shop-2-k4f2.scope' ? kills : 0; },
    now: () => 100_000,
  };
  return { reading, asked };
}

const failed = (command: string, error = 'Exit code 137\nKilled') => ({ hook_event_name: 'PostToolUseFailure', tool_name: 'Bash', tool_input: { command }, error, duration_ms: 20_000 });
const notice = (answer: string) => (JSON.parse(answer) as { hookSpecificOutput: { hookEventName: string; additionalContext: string } }).hookSpecificOutput;

describe('killedAnswer', () => {
  // With jobs on, the guard refuses a run it knows is heavy before it starts, so a killed call is one it let through.
  it('names the cap and what the job queue takes for a call the kernel killed at the cap during it', async () => {
    const { reading, asked } = machine(1);
    const output = notice(await killedAnswer(failed('node scripts/big-import.js'), reading, true));
    expect(output.hookEventName).toBe('PostToolUseFailure');
    expect(output.additionalContext).toContain("this pane's scope at its 4G cap");
    expect(output.additionalContext).toContain("job run -- '<command>'");
    expect(output.additionalContext).toContain('one test file, a smaller input');
    // From the call's start, less the slack.
    expect(asked).toEqual([100_000 - 20_000 - 5_000]);
  });

  it('claims no cap for a kill with the pane under it: the agents filled their shared memory', async () => {
    const text = notice(await killedAnswer(failed('pnpm verify'), machine(1, `0::${SCOPE}\n`, events(0)).reading, true)).additionalContext;
    expect(text).not.toContain('cap while');
    expect(text).toContain('under its own cap');
  });

  it('claims neither the cap nor the shared memory where the scope\'s memory.events cannot be read', async () => {
    const text = notice(await killedAnswer(failed('pnpm verify'), machine(1, `0::${SCOPE}\n`, null).reading, true)).additionalContext;
    expect(text).toMatch(/^Killed for memory: the kernel killed a process in this pane's scope while this ran \(exit 137\)\. If it runs/);
  });

  it('adds nothing to a call killed by anything but the memory cap, or that did not end on SIGKILL', async () => {
    expect(await killedAnswer(failed('pnpm test'), machine(0).reading, true)).toBe('');
    expect(await killedAnswer(failed('pnpm test', 'Exit code 1\nFAIL'), machine(1).reading, true)).toBe('');
    expect(await killedAnswer({ ...failed('x'), tool_name: 'Read' }, machine(1).reading, true)).toBe('');
  });

  it('adds nothing outside an agent scope: an unscoped session, a shell, a job', async () => {
    for (const cgroup of ['0::/user.slice/user-1000.slice/session-2.scope\n', '0::/user.slice/user-1000.slice/user@1000.service/panes.slice/pane-shop-0-a1b2.scope\n', '']) {
      expect(await killedAnswer(failed('pnpm test'), machine(1, cgroup).reading, true)).toBe('');
    }
  });
});

describe('agentScopeOf', () => {
  it("reads the agent's unit off cgroup v2's line, a main's and a task's too", () => {
    expect(agentScopeOf(`0::${SCOPE}\n`)).toEqual({ unit: 'agent-shop-2-k4f2.scope', path: SCOPE });
    expect(agentScopeOf('0::/x/agents.slice/agent-main-shop-k4f2.scope')?.unit).toBe('agent-main-shop-k4f2.scope');
    expect(agentScopeOf('0::/x/jobs.slice/job-shop-j3-k4f2.scope')).toBeNull();
  });
});
