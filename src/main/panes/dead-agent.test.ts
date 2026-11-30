import { describe, expect, it } from 'vitest';
import { callsOf } from '../testing/source-files';
import { deathText, settlePaneDeath, settleSessionEnd } from './dead-agent';
import type { Probe } from '../processes/scope-support';

const UNIT = 'agent-shop-1-k4f2.scope';
const KILL = `${UNIT}: The kernel OOM killer killed some processes in this unit.`;
const MEMORY = `out of memory: the kernel killed processes in its scope (${UNIT}) at its memory cap`;

const journal = (output: string | null): Probe => async () => output;

describe('deathText', () => {
  // The pane execs claude: node-pty gives a killed one exit code 0 and the signal on its own.
  it('names the signal that killed it, not the exit code 0 that comes with it', () => {
    expect(deathText({ code: 0, signal: 9, output: '' })).toBe('killed by SIGKILL');
    // A real-time signal has no name in os.constants.signals.
    expect(deathText({ code: 0, signal: 34, output: '' })).toBe('killed by signal 34');
    expect(deathText({ code: 1, signal: 0, output: '' })).toBe('exit code 1');
    expect(deathText({ code: 1, output: '' })).toBe('exit code 1');
  });

  // Every agent dies at once with the host: an exit code would send main after the wrong cause.
  it('names the pane host lost in place of the exit code it made up', () => {
    expect(deathText({ code: 1, output: 'working…\n', lost: 'its connection closed' }))
      .toBe('pane host lost: its connection closed; the pane last printed: working…');
  });

  // The spawn's error is not something the pane printed.
  it('names a spawn that failed as one', () => {
    expect(deathText({ code: 127, output: '', unstarted: 'no such file' })).toBe('could not start: no such file');
  });

  // The CLI's last screen is drawn with escape codes; its error comes after it as plain lines.
  it('carries the last printed lines, escape codes gone', () => {
    expect(deathText({ code: 1, output: '\x1b[2K\x1b[1Gworking…\r\n\r\nError: ENOSPC: no space left on device\r\n' }))
      .toBe('exit code 1; the pane last printed: working… / Error: ENOSPC: no space left on device');
  });

  // doneReport keeps a notice's last 600 characters: long lines must not push the cause off its front.
  it('caps the printed lines so the cause and the memory sentence after it fit a notice', () => {
    const text = deathText({ code: 0, signal: 9, output: `${'x'.repeat(200)}\n`.repeat(5) });
    expect(text.startsWith('killed by SIGKILL; the pane last printed: …')).toBe(true);
    expect(`${text} (${MEMORY})`.length).toBeLessThanOrEqual(600);
  });
});

describe('settlePaneDeath', () => {
  type Settled = { output: string | null; replaced?: boolean; unit?: string | null; code?: number; signal?: number; lost?: string; agent?: boolean };
  async function settled({ output, replaced = false, unit = UNIT, code = 0, signal = 9, lost, agent = true }: Settled): Promise<string[]> {
    const done: string[] = [];
    await settlePaneDeath(unit, 120_000, { code, signal, output: '', ...(lost === undefined ? {} : { lost }) }, {
      log: (cause, clean) => done.push(`${clean ? 'info' : 'warn'} ${cause}`),
      agent: agent ? { replaced: () => replaced, ended: (why) => done.push(`ended ${why}`), release: () => done.push('released') } : undefined,
    }, journal(output));
    return done;
  }

  it('logs and tells the memory, then lets the pane go', async () => {
    expect(await settled({ output: KILL })).toEqual([`warn killed by SIGKILL (${MEMORY})`, `ended killed by SIGKILL (${MEMORY})`, 'released']);
  });

  // Before, only memory was told: a crash left main waiting on a report that never came.
  it('tells any other death by its signal or exit code, then lets the pane go', async () => {
    expect(await settled({ output: '' })).toEqual(['warn killed by SIGKILL', 'ended killed by SIGKILL', 'released']);
  });

  it('tells a death with no scope, or a journal that would not answer', async () => {
    expect(await settled({ output: null })).toEqual(['warn killed by SIGKILL', 'ended killed by SIGKILL', 'released']);
    expect(await settled({ output: '', unit: null, code: 127, signal: 0 })).toEqual(['warn exit code 127', 'ended exit code 127', 'released']);
  });

  // Enter on the dead pane before the journal answered: the new agent is not the dead one, but the old
  // one still died.
  it('logs, but neither tells nor lets go, a pane an agent started in meanwhile', async () => {
    expect(await settled({ output: KILL, replaced: true })).toEqual([`warn killed by SIGKILL (${MEMORY})`]);
  });

  // Before, a pane's log line took only its exit code, and an agent killed by SIGKILL, which node-pty
  // reports as code 0, read `exited (code 0)` at info.
  it('logs a plain shell by its cause, clean for exit code 0, which never asks the journal', async () => {
    expect(await settled({ output: '', agent: false, signal: 0 })).toEqual(['info exit code 0']);
    expect(await settled({ output: KILL, agent: false, signal: 0 })).toEqual(['info exit code 0']);
    expect(await settled({ output: '', agent: false })).toEqual(['warn killed by SIGKILL']);
    expect(await settled({ output: '', agent: false, lost: 'its connection closed' })).toEqual(['warn pane host lost: its connection closed']);
  });

  // Every door a pane dies through reaches pane-shells.ts's `ended`, and main.ts settles it here once; a
  // screen's session ends in chat-sessions.ts, which settles it with settleSessionEnd. A third door settling or logging a death of its own would
  // skip telling main, as the pane exit did for every death but memory, or log a killed agent as a clean
  // exit, or not at all, as a screen's death was. Each asks memoryEnding, which skips a clean end.
  it('is the one place a pane death is settled and logged, beside the screen session end', () => {
    expect(callsOf('settlePaneDeath(')).toEqual({ 'src/main/main.ts': 1, 'src/main/panes/dead-agent.ts': 1 });
    expect(callsOf('paneExitEntry(')).toEqual({ 'src/main/main.ts': 1, 'src/main/chat/chat-sessions.ts': 1 });
    expect(callsOf('settleSessionEnd(')).toEqual({ 'src/main/chat/chat-sessions.ts': 1, 'src/main/panes/dead-agent.ts': 1 });
    expect(callsOf('memoryEnding(')).toEqual({ 'src/main/panes/dead-agent.ts': 2, 'src/main/processes/out-of-memory.ts': 1 });
    expect(callsOf('main.ended(')).toEqual({ 'src/main/panes/pane-shells.ts': 2 });
  });
});

describe('settleSessionEnd', () => {
  async function settled(said: string | null, output: string | null): Promise<string[]> {
    const done: string[] = [];
    const asked = journal(output);
    await settleSessionEnd(said, UNIT, 120_000, {
      log: (cause, clean) => done.push(`${clean ? 'info' : 'warn'} ${cause}`),
      told: (why) => done.push(`told ${why}`),
    }, async (...args) => { done.push('asked'); return asked(...args); });
    return done;
  }

  // Flipping the clean end would log every screen the kernel killed at info, as a clean end.
  it('logs a session that ended without an error at info, never asking the journal', async () => {
    expect(await settled(null, KILL)).toEqual(['info no error', 'told null']);
  });

  it('logs and tells an error with the memory after it, at warn', async () => {
    expect(await settled('terminated by signal SIGKILL', KILL))
      .toEqual(['asked', `warn terminated by signal SIGKILL (${MEMORY})`, `told terminated by signal SIGKILL (${MEMORY})`]);
  });

  it('logs and tells an error the memory had no part in, as it was said', async () => {
    expect(await settled('exit code 1', '')).toEqual(['asked', 'warn exit code 1', 'told exit code 1']);
  });
});
