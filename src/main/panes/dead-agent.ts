import { constants } from 'node:os';
import { tailLines } from '../../shared/manager/manager';
import { printableLines } from '../../shared/manager/tasks';
import { tail } from '../../shared/workers/done-report';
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

// How a pane's shell ended, as pane-shells.ts hands it on: its exit code and the signal that killed it,
// if one did, the end of what it printed, raw, and, for a shell with no exit of its own, why: the pane
// host lost under it (`lost`), or a spawn that failed (`unstarted`, its error).
export type Death = { code: number; signal?: number; output: string; lost?: string; unstarted?: string };

// An agent pane execs claude, so no shell above it turns a signal into 128 + n: node-pty reports such
// a death as exit code 0 and the signal on its own, 0 when there was none.
function exitText(code: number, signal?: number): string {
  if (signal === undefined || signal === 0) return `exit code ${code}`;
  const name = Object.entries(constants.signals).find(([, number]) => number === signal)?.[0];
  return `killed by ${name ?? `signal ${signal}`}`;
}

// What of the pane's last lines a notice carries: doneReport keeps only its last 600 characters, so the
// lines are capped on their own and the cause before them, with the out-of-memory sentence after, fits.
const PRINTED_KEPT = 400;

// Why the agent died, as its main's notice says it: its exit code or signal, the pane host lost under
// it, which gives none of its own and ends every pane at once, or the spawn that failed, with the last
// lines the pane printed. The kernel's out-of-memory kill is added after it by endedWith, as a
// screen's error has it.
export function deathText(death: Death): string {
  // A pty ends a line with \r\n, which printableLines would read as a carriage return over the line.
  const lines = tailLines(printableLines(death.output.replaceAll('\r\n', '\n')));
  const said = lines.length === 0 ? '' : `; the pane last printed: ${tail(lines.join(' / '), PRINTED_KEPT)}`;
  const cause = death.lost !== undefined ? `pane host lost: ${death.lost}`
    : death.unstarted !== undefined ? `could not start: ${death.unstarted}` : exitText(death.code, death.signal);
  return `${cause}${said}`;
}

// The dead agent settled once the journal says whether it was memory: told to its main, then its pane
// let go. Its main is known only while the pane still runs the agent, so both wait for the journal.
// Enter on the dead pane or a `pane run` into it may have started an agent there meanwhile
// (`replaced`): that one is neither dead nor to be let go.
export async function settleDeadAgent(
  unit: string | null, endedAt: number, death: Death,
  ports: { replaced(): boolean; ended(why: string): void; release(): void }, journal?: Probe,
): Promise<void> {
  const said = deathText(death);
  const why = await endedWith(said, unit, endedAt, journal).catch(() => said);
  if (ports.replaced()) return;
  ports.ended(why);
  ports.release();
}
