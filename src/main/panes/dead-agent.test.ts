import { describe, expect, it } from 'vitest';
import { callsOf } from '../testing/source-files';
import { deathText, settleDeadAgent } from './dead-agent';
import type { Probe } from '../processes/scope-support';

const UNIT = 'agent-shop-1-k4f2.scope';
const KILL = `${UNIT}: The kernel OOM killer killed some processes in this unit.`;
const MEMORY = `out of memory: the kernel killed processes in its scope (${UNIT}) at its 8G cap`;

const journal = (output: string | null): Probe => async () => output;

describe('deathText', () => {
  it('names the signal a shell reports as 128 + n', () => {
    expect(deathText(137, '')).toBe('exit code 137 (SIGKILL)');
    expect(deathText(1, '')).toBe('exit code 1');
  });

  // Every agent dies at once with the host: an exit code would send main after the wrong cause.
  it('names the pane host lost in place of the exit code it made up', () => {
    expect(deathText(1, 'working…\n', 'its connection closed')).toBe('pane host lost: its connection closed; the pane last printed: working…');
  });

  // The CLI's last screen is drawn with escape codes; its error comes after it as plain lines.
  it('carries the last printed lines, escape codes gone', () => {
    expect(deathText(1, '\x1b[2K\x1b[1Gworking…\r\n\r\nError: ENOSPC: no space left on device\r\n'))
      .toBe('exit code 1; the pane last printed: working… / Error: ENOSPC: no space left on device');
  });

});

describe('settleDeadAgent', () => {
  function settled(output: string | null, { replaced = false, unit = UNIT as string | null, code = 137 } = {}): Promise<string[]> {
    const done: string[] = [];
    return settleDeadAgent(unit, 120_000, { code, output: '' }, {
      replaced: () => replaced, ended: (why) => done.push(`ended ${why}`), release: () => done.push('released'),
    }, journal(output)).then(() => done);
  }

  it('tells the memory, then lets the pane go', async () => {
    expect(await settled(KILL)).toEqual([`ended exit code 137 (SIGKILL) (${MEMORY})`, 'released']);
  });

  // Before, only memory was told: a crash left main waiting on a report that never came.
  it('tells any other death by its exit code, then lets the pane go', async () => {
    expect(await settled('')).toEqual(['ended exit code 137 (SIGKILL)', 'released']);
  });

  it('tells a death with no scope, or a journal that would not answer', async () => {
    expect(await settled(null)).toEqual(['ended exit code 137 (SIGKILL)', 'released']);
    expect(await settled('', { unit: null, code: 127 })).toEqual(['ended exit code 127', 'released']);
  });

  // Enter on the dead pane before the journal answered: the new agent is not the dead one.
  it('neither tells nor lets go a pane an agent started in meanwhile', async () => {
    expect(await settled(KILL, { replaced: true })).toEqual([]);
  });

  // Every door a terminal agent dies through reaches pane-shells.ts's `ended`, and main.ts settles it
  // here once: a second door settling a death of its own would skip telling main, as the pane exit did
  // for every death but memory.
  it('is the one place a terminal agent death is settled', () => {
    expect(callsOf('settleDeadAgent(')).toEqual({ 'src/main/main.ts': 1, 'src/main/panes/dead-agent.ts': 1 });
    expect(callsOf('main.ended(')).toEqual({ 'src/main/panes/pane-shells.ts': 2 });
  });
});
