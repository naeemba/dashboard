import { describe, expect, it } from 'vitest';
import { agentScopeOf, killedAnswer, killedNotice, type KilledMachine } from './killed-at-cap';

const SCOPE = '/user.slice/user-1000.slice/user@1000.service/agents.slice/agent-shop-2-k4f2.scope';

// A machine whose hook runs in an agent's scope capped at 4G, with `kills` kills in the journal since
// the time asked, and the time it was asked from.
function machine(kills: number, cgroup = `0::${SCOPE}\n`) {
  const asked: number[] = [];
  const reading: KilledMachine = {
    cgroup: () => cgroup,
    memoryMax: (path) => (path === SCOPE ? '4294967296' : null),
    kills: async (unit, sinceMs) => { asked.push(sinceMs); return unit === 'agent-shop-2-k4f2.scope' ? kills : 0; },
    now: () => 100_000,
  };
  return { reading, asked };
}

const failed = (command: string, error = 'Exit code 137\nKilled') => ({ hook_event_name: 'PostToolUseFailure', tool_name: 'Bash', tool_input: { command }, error, duration_ms: 20_000 });
const notice = (answer: string) => (JSON.parse(answer) as { hookSpecificOutput: { hookEventName: string; additionalContext: string } }).hookSpecificOutput;

describe('killedAnswer', () => {
  it('names the cap and the job run line for a heavy run the kernel killed for memory during the call', async () => {
    const { reading, asked } = machine(1);
    const output = notice(await killedAnswer(failed('pnpm test'), reading));
    expect(output.hookEventName).toBe('PostToolUseFailure');
    expect(output.additionalContext).toContain("this pane's scope at its 4G cap");
    expect(output.additionalContext).toContain(`job run -- 'pnpm test'`);
    // From the call's start, less the slack.
    expect(asked).toEqual([100_000 - 20_000 - 5_000]);
  });

  it('adds nothing to a call killed by anything but the memory cap, or that did not end on SIGKILL', async () => {
    expect(await killedAnswer(failed('pnpm test'), machine(0).reading)).toBe('');
    expect(await killedAnswer(failed('pnpm test', 'Exit code 1\nFAIL'), machine(1).reading)).toBe('');
    expect(await killedAnswer({ ...failed('x'), tool_name: 'Read' }, machine(1).reading)).toBe('');
  });

  it('adds nothing outside an agent scope: an unscoped session, a shell, a job', async () => {
    for (const cgroup of ['0::/user.slice/user-1000.slice/session-2.scope\n', '0::/user.slice/user-1000.slice/user@1000.service/panes.slice/pane-shop-0-a1b2.scope\n', '']) {
      expect(await killedAnswer(failed('pnpm test'), machine(1, cgroup).reading)).toBe('');
    }
  });
});

describe('killedNotice', () => {
  it('tells a run job run would refuse what the queue takes, and to hold less otherwise', () => {
    const text = killedNotice('node scripts/big-import.js', null);
    expect(text).toContain('at its memory cap');
    expect(text).toContain("job run -- '<command>'");
    expect(text).toContain('one test file, a smaller input');
  });

  it('names only the heavy run of a longer line', () => {
    expect(killedNotice('cd web && pnpm build 2>&1 | tail -5', '4G')).toContain(`job run -- 'cd web && pnpm build'`);
  });
});

describe('agentScopeOf', () => {
  it("reads the agent's unit off cgroup v2's line, a main's and a task's too", () => {
    expect(agentScopeOf(`0::${SCOPE}\n`)).toEqual({ unit: 'agent-shop-2-k4f2.scope', path: SCOPE });
    expect(agentScopeOf('0::/x/agents.slice/agent-main-shop-k4f2.scope')?.unit).toBe('agent-main-shop-k4f2.scope');
    expect(agentScopeOf('0::/x/jobs.slice/job-shop-j3-k4f2.scope')).toBeNull();
  });
});
