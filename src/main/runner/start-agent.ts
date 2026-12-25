import { mkdirSync } from 'node:fs';
import path from 'node:path';
import type { ScopedCommand } from '../processes/scope';
import { FIRST_SWITCHES, type SandboxRequest } from '../sandbox/sandbox-request';
import { startInSandbox, type SandboxStart } from '../sandbox/start-in-sandbox';
import type { AgentStart, Protection } from './runner-protocol';

// Starts a session's agent in the sandbox, or without one where this machine has none.
//
// Only the machine may be the reason to go without. A refusal can also be about the project: a link in a
// worktree's place, a `.git` that leads elsewhere. An agent makes those, and starting anyway would give
// the next one the person's full rights. So the runner tries the sandbox once by itself, before it has
// started any agent, and a refusal counts as the machine's only when it is the one that try got.

export type StartedAgent = Pick<Exclude<SandboxStart, { refused: string }>, 'process' | 'ended'> & { protection: Protection };
export type StartAgent = (start: AgentStart) => Promise<StartedAgent | { refused: string }>;

const UNSCOPED: ScopedCommand = { file: '', args: [], unit: null };
export const READ_ONLY_NEEDS_SANDBOX = 'Read only is held by the sandbox, so nothing was started.';

// Why this machine starts nothing in the sandbox, or null when it does.
async function machineRefusal(folder: string, runtimeFile: string): Promise<string | null> {
  const [own, cacheFolder] = ['empty', 'cache'].map((name) => path.join(folder, 'try', name));
  mkdirSync(own, { recursive: true });
  const request: SandboxRequest = {
    role: 'manager', folder: own, recipe: { folders: [], settings: [], projectSettings: [] }, switches: FIRST_SWITCHES,
    gitFolder: null, agentFolders: [], moreFolders: [], appFolders: [], cacheFolder, recordsFolder: folder,
    environment: { PATH: process.env.PATH ?? '' },
  };
  const tried = await startInSandbox(request, { program: 'true', programArguments: [] }, { runtimeFile, scope: UNSCOPED });
  if ('refused' in tried) return tried.refused;
  await tried.ended;
  return null;
}

export function agentStarter(folder: string, runtimeFile: string): StartAgent {
  // A try that could not be made says nothing about the machine, so every refusal stands.
  const machine = machineRefusal(folder, runtimeFile).catch(() => null);
  return async ({ sandbox, program, scope, level }) => {
    const refusal = await machine;
    if (level === 'read-only' && !sandbox.switches.sandbox) return { refused: READ_ONLY_NEEDS_SANDBOX };
    const started = await startInSandbox(sandbox, program, { runtimeFile, scope });
    if (!('refused' in started)) {
      const { process, ended } = started;
      return { process, ended, protection: started.isProtected ? { isProtected: true, notes: started.notes } : { isProtected: false, reason: started.reason } };
    }
    if (started.refused !== refusal) return started;
    if (level === 'read-only') return { refused: `${started.refused} ${READ_ONLY_NEEDS_SANDBOX}` };
    const open = await startInSandbox({ ...sandbox, switches: { ...sandbox.switches, sandbox: false } }, program, { runtimeFile, scope });
    if ('refused' in open) return open;
    return { process: open.process, ended: open.ended, protection: { isProtected: false, reason: started.refused } };
  };
}
