import { writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import type { Refused } from '../../shared/app/bridge';
import { textValues } from '../../shared/app/is-record';
import { posixQuoted } from '../../shared/panes/shell';
import { isRefused } from '../actions/action';
import type { Job } from '../jobs/jobs';
import { outsideEveryAgent } from '../sandbox/outside-programs';
import { realRequest } from '../sandbox/real-request';
import type { SandboxRequest } from '../sandbox/sandbox-request';
import { placeOfSession, type AgentPlace } from './agent-place';
import type { AgentSetup } from './agent-launch';
import type { StoredSession } from './agent-store';
import type { SandboxedJob } from './sandboxed-job';

// What a job of an agent in the sandbox runs as. The queue runs a job outside every sandbox, so the job's
// command goes into one of its own, made from what the records say of the session: its place, its level and its
// switches. Nothing the agent sent is in the environment of what runs outside, and that starts in the folder of
// `file`, which no agent sees: a version manager's `node` is whichever one the folder it is run in names.

export type JobSandboxPorts = {
  entry: string;
  session(id: string): StoredSession | undefined;
  place(folder: string): AgentPlace | Refused;
  sandboxOf(session: string, setup: AgentSetup, place: AgentPlace): Promise<SandboxRequest | Refused>;
  // The app's own, with the PATH of the login shell.
  environment(): Promise<Record<string, string | undefined>>;
};

// Throws what the queue then says of the job: it never started, and why.
export async function sandboxedJob(ports: JobSandboxPorts, { session = '', folder, command }: Pick<Job, 'session' | 'folder' | 'command'>, file: string): Promise<Pick<Job, 'folder' | 'command' | 'environment'>> {
  const stored = ports.session(session);
  if (stored === undefined) throw new Error('The session that asked for this job is gone');
  const place = placeOfSession(stored, ports.place);
  if (isRefused(place)) throw new Error(place.refused);
  // Where this machine has no sandbox, the agent has none either.
  const switches = stored.protection?.isProtected === false ? { ...stored.switches, sandbox: false } : stored.switches;
  const sandbox = await ports.sandboxOf(session, { ...stored, sandbox: switches }, place);
  if (isRefused(sandbox)) throw new Error(sandbox.refused);
  const real = realRequest(sandbox, homedir());
  if ('refused' in real) throw new Error(real.refused);
  const environment = textValues(await ports.environment());
  const { searchPath, find } = outsideEveryAgent(real.request, environment.PATH ?? '');
  const node = find('node');
  if (node === undefined) throw new Error('node is not installed, or only where an agent could have put it');
  // It has the agent's own variables, and the pane host shows its arguments to every program.
  writeFileSync(file, JSON.stringify({ sandbox, folder, command } satisfies SandboxedJob), { mode: 0o600 });
  return { folder: path.dirname(file), command: `exec ${posixQuoted(node)} ${posixQuoted(ports.entry)} --job ${posixQuoted(file)}`, environment: { ...environment, PATH: searchPath } };
}
