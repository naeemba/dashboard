import { describe, expect, it } from 'vitest';
import { endedWith, OUT_OF_MEMORY_MESSAGE, outOfMemoryEnding, outOfMemoryKills, settleDeadAgent } from './out-of-memory';
import type { Probe } from './scope-support';

const KILL = 'agent-shop-1-k4f2.scope: The kernel OOM killer killed some processes in this unit.';

function journal(output: string | null): Probe & { asked: string[][] } {
  const asked: string[][] = [];
  return Object.assign(async (file: string, args: string[]) => { asked.push([file, ...args]); return output; }, { asked });
}

describe('outOfMemoryKills', () => {
  it("asks the user journal for the unit's out-of-memory lines since the time given", async () => {
    const read = journal(`${KILL}\n${KILL}\n`);
    expect(await outOfMemoryKills('agent-shop-1-k4f2.scope', 1_700_000_000_900, read)).toBe(2);
    expect(read.asked).toEqual([[
      'journalctl', '--user', '--quiet', '--no-pager', '--output=cat', '--since=@1700000000',
      'USER_UNIT=agent-shop-1-k4f2.scope', `MESSAGE_ID=${OUT_OF_MEMORY_MESSAGE}`,
    ]]);
  });

  it('counts none for a journal that printed nothing or would not answer', async () => {
    expect(await outOfMemoryKills('agent-shop-1-k4f2.scope', 0, journal(''))).toBe(0);
    expect(await outOfMemoryKills('agent-shop-1-k4f2.scope', 0, journal(null))).toBe(0);
  });

  it('asks nothing for an unscoped process, every one off Linux', async () => {
    const read = journal(KILL);
    expect(await outOfMemoryKills(null, 0, read)).toBe(0);
    expect(read.asked).toEqual([]);
  });
});

describe('outOfMemoryEnding', () => {
  it('names the memory and the cap for a kill in the minute before the end', async () => {
    const read = journal(KILL);
    expect(await outOfMemoryEnding('agent-shop-1-k4f2.scope', 120_000, read))
      .toBe('out of memory: the kernel killed processes in its scope (agent-shop-1-k4f2.scope) at its 8G cap');
    expect(read.asked[0]).toContain('--since=@60');
  });

  it('says nothing when the kernel killed nothing', async () => {
    expect(await outOfMemoryEnding('agent-shop-1-k4f2.scope', 120_000, journal(''))).toBeNull();
  });
});

describe('endedWith', () => {
  it("adds the memory to a session's error, and leaves any other error as it was", async () => {
    expect(await endedWith('Claude Code process terminated by signal SIGKILL', 'agent-shop-1-k4f2.scope', 120_000, journal(KILL)))
      .toBe('Claude Code process terminated by signal SIGKILL (out of memory: the kernel killed processes in its scope (agent-shop-1-k4f2.scope) at its 8G cap)');
    expect(await endedWith('The screen host stopped', 'agent-shop-1-k4f2.scope', 120_000, journal(''))).toBe('The screen host stopped');
  });
});

describe('settleDeadAgent', () => {
  function settled(output: string | null, replaced = false): Promise<string[]> {
    const done: string[] = [];
    return settleDeadAgent('agent-shop-1-k4f2.scope', 120_000, {
      replaced: () => replaced, ended: (why) => done.push(`ended ${why}`), release: () => done.push('released'),
    }, journal(output)).then(() => done);
  }

  it('tells the memory, then lets the pane go', async () => {
    expect(await settled(KILL)).toEqual([
      'ended out of memory: the kernel killed processes in its scope (agent-shop-1-k4f2.scope) at its 8G cap', 'released',
    ]);
  });

  it('only lets the pane go when it was not memory', async () => {
    expect(await settled('')).toEqual(['released']);
  });

  // Enter on the dead pane before the journal answered: the new agent is not the dead one.
  it('neither tells nor lets go a pane an agent started in meanwhile', async () => {
    expect(await settled(KILL, true)).toEqual([]);
  });
});
