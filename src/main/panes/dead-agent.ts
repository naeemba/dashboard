import { constants } from 'node:os';
import { tailLines } from '../../shared/manager/manager';
import { printableLines } from '../../shared/manager/tasks';
import { endedWith } from '../processes/out-of-memory';
import type { Probe } from '../processes/scope-support';

// A terminal agent pane's death, from every way one dies: its shell exiting (Claude crashed, was killed,
// or was /exited), a shell that would not spawn, the pane host lost under it. All of them reach
// pane-shells.ts's `ended`, and main.ts hands each one here; a death the app asked for (a close, a
// release, a worktree removal) takes the pane out of the shells map or off its agent first, so it never
// arrives. Its main is told why through session-requests.ts's `ended`, the door a screen worker's death
// takes too, which says nothing of a worker whose work had already ended.

// How much of the pane's raw output pane-shells.ts keeps for this: enough for the error a crashing CLI
// prints after its last screen, escape codes and all.
export const DEATH_OUTPUT_KEPT = 8000;

// A shell reports a child killed by signal n as 128 + n.
const SIGNAL_EXIT_BASE = 128;

function exitText(exitCode: number): string {
  const signal = Object.entries(constants.signals).find(([, number]) => number === exitCode - SIGNAL_EXIT_BASE)?.[0];
  return signal === undefined ? `exit code ${exitCode}` : `exit code ${exitCode} (${signal})`;
}

// Why the agent died, as its main's notice says it: its exit code, or the pane host lost under it, which
// gives none of its own and ends every pane at once, with the last lines the pane printed. The kernel's
// out-of-memory kill is added after it by endedWith, as a screen's error has it.
export function deathText(exitCode: number, output: string, lost?: string): string {
  // A pty ends a line with \r\n, which printableLines would read as a carriage return over the line.
  const lines = tailLines(printableLines(output.replaceAll('\r\n', '\n')));
  const said = lines.length === 0 ? '' : `; the pane last printed: ${lines.join(' / ')}`;
  return `${lost === undefined ? exitText(exitCode) : `pane host lost: ${lost}`}${said}`;
}

// The dead agent settled once the journal says whether it was memory: told to its main, then its pane
// let go. Its main is known only while the pane still runs the agent, so both wait for the journal.
// Enter on the dead pane or a `pane run` into it may have started an agent there meanwhile
// (`replaced`): that one is neither dead nor to be let go.
export async function settleDeadAgent(
  unit: string | null, endedAt: number, exit: { code: number; output: string; lost?: string },
  ports: { replaced(): boolean; ended(why: string): void; release(): void }, journal?: Probe,
): Promise<void> {
  const said = deathText(exit.code, exit.output, exit.lost);
  const why = await endedWith(said, unit, endedAt, journal).catch(() => said);
  if (ports.replaced()) return;
  ports.ended(why);
  ports.release();
}
