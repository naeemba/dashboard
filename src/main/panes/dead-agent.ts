import { constants } from 'node:os';
import { tailLines } from '../../shared/manager/manager';
import { printableLines } from '../../shared/app/printable-lines';
import { tail } from '../../shared/workers/done-report';
import { memoryEnding, withEnding } from '../processes/out-of-memory';
import type { Probe } from '../processes/scope-support';

// A pane's death, from every way one dies: its shell exiting (a crash, a kill, an `exit` or a /exit), a
// shell that would not spawn, the pane host lost under it. All of them reach pane-shells.ts's `ended`,
// and core.ts hands each one here; a death the app asked for (a close, a release, a worktree removal)
// takes the pane out of the shells map or off its agent first, so it never arrives. Every one is
// logged by its cause; a terminal agent's main is also told why through session-requests.ts's `ended`,
// the door a screen worker's death takes too, which says nothing of a worker whose work had already
// ended.

// How much of the pane's raw output pane-shells.ts keeps for this: enough for the error a crashing CLI
// prints after its last screen, escape codes and all.
export const DEATH_OUTPUT_KEPT = 8000;

// How a pane's shell ended, as pane-shells.ts hands it on: its exit code and the signal that killed it,
// if one did, the end of what it printed, raw, and, for a shell with no exit of its own, why: the pane
// host lost under it (`lost`), or a spawn that failed (`unstarted`, its error).
export type Death = { code: number; signal?: number; output: string; lost?: string; unstarted?: string };

// An agent pane execs claude, so no shell above it turns a signal into 128 + n: node-pty reports such
// a death as exit code 0 and the signal on its own, 0 when there was none.
function signalled(signal?: number): boolean {
  return signal !== undefined && signal !== 0;
}
function exitText(code: number, signal?: number): string {
  if (!signalled(signal)) return `exit code ${code}`;
  const name = Object.entries(constants.signals).find(([, number]) => number === signal)?.[0];
  return `killed by ${name ?? `signal ${signal}`}`;
}

// What of the pane's last lines a notice carries: doneReport keeps only its last 600 characters, so the
// lines are capped on their own and the cause before them, with the out-of-memory sentence after, fits.
const PRINTED_KEPT = 400;

// Why the agent died, as its main's notice says it: its exit code or signal, the pane host lost under
// it, which gives none of its own and ends every pane at once, or the spawn that failed, with the last
// lines the pane printed. The kernel's out-of-memory kill is added after it by withEnding, as a
// screen's error has it.
export function deathText(death: Death): string {
  // A pty ends a line with \r\n, which printableLines would read as a carriage return over the line.
  const lines = tailLines(printableLines(death.output.replaceAll('\r\n', '\n')));
  const said = lines.length === 0 ? '' : `; the pane last printed: ${tail(lines.join(' / '), PRINTED_KEPT)}`;
  return `${deathCause(death)}${said}`;
}

// Why a pane's shell ended, in a few words: the log's line for every pane and the start of an agent's
// notice.
function deathCause(death: Death): string {
  if (death.lost !== undefined) return `pane host lost: ${death.lost}`;
  return death.unstarted !== undefined ? `could not start: ${death.unstarted}` : exitText(death.code, death.signal);
}

// Exit code 0 from a shell that started, was not killed and whose host stayed: the one end logged as info.
function cleanExit(death: Death): boolean {
  return death.code === 0 && !signalled(death.signal) && death.lost === undefined && death.unstarted === undefined;
}

// Every pane's death settled once the journal says whether it was memory: logged, by its cause alone,
// and, for an agent (`agent`), told to its main, then its pane let go. Its main is known only while the
// pane still runs the agent, so both wait for the journal. Enter on the dead pane or a `pane run` into
// it may have started an agent there meanwhile (`replaced`): that one is neither dead nor to be let go.
// Only an end that was not clean asks the journal (memoryEnding).
export async function settlePaneDeath(
  unit: string | null, endedAt: number, death: Death,
  ports: { log(cause: string, clean: boolean): void; agent?: { replaced(): boolean; ended(why: string): void; release(): void } },
  journal?: Probe,
): Promise<void> {
  const clean = cleanExit(death);
  const ending = await memoryEnding(clean, unit, endedAt, journal);
  ports.log(withEnding(deathCause(death), ending), clean);
  const { agent } = ports;
  if (agent === undefined || agent.replaced()) return;
  agent.ended(withEnding(deathText(death), ending));
  agent.release();
}

// A screen session's end, as settlePaneDeath settles a pane's: `said` is the session's error, null for
// one that ended without one, the one end logged as info and the only one that never asks the journal.
// Logged by that error, with the memory after it, then told to the screen.
export async function settleSessionEnd(
  said: string | null, unit: string | null, endedAt: number,
  ports: { log(cause: string, clean: boolean): void; told(why: string | null): void },
  journal?: Probe,
): Promise<void> {
  const clean = said === null;
  const ending = await memoryEnding(clean, unit, endedAt, journal);
  const why = said === null ? null : withEnding(said, ending);
  ports.log(why ?? 'no error', clean);
  ports.told(why);
}
