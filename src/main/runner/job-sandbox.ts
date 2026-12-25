import { writeFileSync } from 'node:fs';
import type { Refused } from '../../shared/app/bridge';
import { textValues } from '../../shared/app/is-record';
import { posixQuoted } from '../../shared/panes/shell';
import { isRefused } from '../actions/action';
import type { Job } from '../jobs/jobs';
import type { SandboxRequest } from '../sandbox/sandbox-request';
import type { AgentPlace } from './agent-place';
import type { AgentSetup } from './agent-launch';
import type { StoredSession } from './agent-store';
import type { SandboxedJob } from './sandboxed-job';

// What a job of an agent in the sandbox runs as. The queue runs a job outside every sandbox, so the job's
// command goes into one of its own, made from what the records say of the session: its place, its level and its
// switches. Nothing the agent sent is in the environment of what runs outside.

export type JobSandboxPorts = {
  entry: string;
  session(id: string): StoredSession | undefined;
  place(folder: string): AgentPlace | Refused;
  sandboxOf(session: string, setup: AgentSetup, place: AgentPlace): Promise<SandboxRequest | Refused>;
  // The app's own, with the PATH of the login shell.
  environment(): Promise<Record<string, string | undefined>>;
};

// Throws what the queue then says of the job: it never started, and why.
export async function sandboxedJob(ports: JobSandboxPorts, { session = '', folder, command }: Pick<Job, 'session' | 'folder' | 'command'>, file: string): Promise<Pick<Job, 'command' | 'environment'>> {
  const stored = ports.session(session);
  if (stored === undefined) throw new Error('The session that asked for this job is gone');
  const place = ports.place(stored.folder);
  if (isRefused(place)) throw new Error(place.refused);
  if (place.role.role !== stored.role || place.project !== stored.project) throw new Error(`${stored.folder} is no longer what it was when the session started`);
  // Where this machine has no sandbox, the agent has none either.
  const switches = stored.protection?.isProtected === false ? { ...stored.switches, sandbox: false } : stored.switches;
  const sandbox = await ports.sandboxOf(session, { ...stored, sandbox: switches }, place);
  if (isRefused(sandbox)) throw new Error(sandbox.refused);
  // It has the agent's own variables, and the pane host shows its arguments to every program.
  writeFileSync(file, JSON.stringify({ sandbox, folder, command } satisfies SandboxedJob), { mode: 0o600 });
  return { command: `exec node ${posixQuoted(ports.entry)} --job ${posixQuoted(file)}`, environment: textValues(await ports.environment()) };
}
