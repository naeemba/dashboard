import { appendFileSync, closeSync, fstatSync, mkdirSync, openSync, readSync } from 'node:fs';
import path from 'node:path';
import type { AgentRecord } from '../../shared/agents/agent-record';
import { isRecord } from '../../shared/app/is-record';
import type { PermissionLevel } from '../agents/profiles/profile';
import type { SandboxRole, SandboxSwitches } from '../sandbox/sandbox-request';
import type { AgentStart, Protection } from './runner-protocol';

// A session's events on their way from the runner to the records: a plain file, one JSON value per line,
// only added to. The runner may be of an older build than the app and must not write in a database whose
// layout just changed, so the file says its version and the app reads every version up to its own.
//
// A new file for each run of the session, taken away once the app has all of it. `order` goes on from the
// run before, so a line read twice is known by its number.

export const SPOOL_VERSION = 1;

export type SpoolHeader = {
  version: number;
  session: string;
  agent: string;
  project: string;
  role: SandboxRole['role'];
  folder: string;
  level: PermissionLevel;
  model: string | null;
  effort: string | null;
  switches: SandboxSwitches;
};

// Why the runner let a session go. `question`: it waits for the person's answer, and nobody was there.
export type ClosedReason = 'finished' | 'question' | 'stopped' | 'time-limit' | 'agent-ended' | 'could-not-start';

type SpoolEntry =
  // `session` is the agent's own id, which resumes it.
  | { kind: 'opened'; session: string; protection: Protection }
  // As the connection told it (AgentEvent). Its session is the agent's too, or a subagent's.
  | { kind: 'event'; session: string | null; record: AgentRecord }
  | { kind: 'closed'; reason: ClosedReason; detail?: string };
export type SpoolLine = { order: number; time: string } & SpoolEntry;

export type Spool = { append(entry: SpoolEntry): void; close(): void };

export const spoolFolder = (runnerFolder: string): string => path.join(runnerFolder, 'spool');
export const spoolFile = (runnerFolder: string, session: string): string => path.join(spoolFolder(runnerFolder), `${session}.jsonl`);

export function headerOf({ session, agent, project, level, model, effort, sandbox }: AgentStart, folder: string): SpoolHeader {
  return { version: SPOOL_VERSION, session, agent, project, role: sandbox.role, folder, level, model, effort, switches: sandbox.switches };
}

// Refuses a file that is there: the app has not read it to its end, or another runner writes in it.
export function createSpool(file: string, header: SpoolHeader, after: number): Spool {
  mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const open = openSync(file, 'wx', 0o600);
  const write = (value: unknown): void => appendFileSync(open, `${JSON.stringify(value)}\n`);
  write(header);
  let order = after;
  return {
    append: (entry) => write({ order: (order += 1), time: new Date().toISOString(), ...entry }),
    close: () => closeSync(open),
  };
}

const NEWLINE = 0x0a;

function readFrom(file: string, start: number): Buffer {
  const open = openSync(file, 'r');
  try {
    const buffer = Buffer.alloc(Math.max(0, fstatSync(open).size - start));
    let filled = 0;
    for (let read = -1; read !== 0 && filled < buffer.length; filled += read) read = readSync(open, buffer, filled, buffer.length - filled, start + filled);
    return buffer.subarray(0, filled);
  } finally {
    closeSync(open);
  }
}

// The whole lines from the byte `start` on, and where the next read begins. A line cut off by a crash has
// no end, or after a power cut is no JSON: it is left where it is, and nothing past it is read.
export function readLines(file: string, start: number): { values: unknown[]; next: number } {
  const bytes = readFrom(file, start);
  const values: unknown[] = [];
  let next = 0;
  for (let end = bytes.indexOf(NEWLINE); end !== -1; end = bytes.indexOf(NEWLINE, next)) {
    try {
      values.push(JSON.parse(bytes.toString('utf8', next, end)));
    } catch {
      break;
    }
    next = end + 1;
  }
  return { values, next: start + next };
}

export function isSpoolHeader(value: unknown): value is SpoolHeader {
  return isRecord(value) && typeof value.version === 'number' && typeof value.session === 'string';
}
