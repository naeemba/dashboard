import { describe, expect, it } from 'vitest';
import { capShown, memoryEnding, withEnding, OUT_OF_MEMORY_MESSAGE, outOfMemoryEnding, outOfMemoryKills } from './out-of-memory';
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
      .toBe('out of memory: the kernel killed processes in its scope (agent-shop-1-k4f2.scope) at its memory cap');
    expect(read.asked[0]).toContain('--since=@60');
  });

  it('says nothing when the kernel killed nothing', async () => {
    expect(await outOfMemoryEnding('agent-shop-1-k4f2.scope', 120_000, journal(''))).toBeNull();
  });
});

describe('memoryEnding and withEnding', () => {
  it("adds the memory to a session's error, and leaves any other error as it was", async () => {
    const said = 'Claude Code process terminated by signal SIGKILL';
    expect(withEnding(said, await memoryEnding(false, 'agent-shop-1-k4f2.scope', 120_000, journal(KILL))))
      .toBe(`${said} (out of memory: the kernel killed processes in its scope (agent-shop-1-k4f2.scope) at its memory cap)`);
    expect(withEnding('The screen host stopped', await memoryEnding(false, 'agent-shop-1-k4f2.scope', 120_000, journal('')))).toBe('The screen host stopped');
  });

  // A plain shell's `exit` would otherwise run journalctl, and a /exit after a killed tsc read as memory.
  it('never asks the journal of a clean end', async () => {
    let asked = false;
    expect(await memoryEnding(true, 'agent-shop-1-k4f2.scope', 120_000, async () => { asked = true; return KILL; })).toBeNull();
    expect(asked).toBe(false);
  });

  it('reads a journal that failed as no memory', async () => {
    expect(await memoryEnding(false, 'agent-shop-1-k4f2.scope', 120_000, async () => { throw new Error('gone'); })).toBeNull();
  });
});

describe('capShown', () => {
  it('shows memory.max in gigabytes, and nothing for none', () => {
    expect(capShown('4294967296')).toBe('4G');
    expect(capShown('6979321856')).toBe('6.5G');
    expect(capShown('max')).toBeNull();
    expect(capShown(null)).toBeNull();
  });
});
