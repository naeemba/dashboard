import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { openDoor, type Door } from '../door/door';
import { UNSCOPED } from '../processes/scope';
import { FIRST_SWITCHES, type SandboxRequest } from '../sandbox/sandbox-request';
import { startInSandbox, type SandboxStart } from '../sandbox/start-in-sandbox';
import type { TurnCheck } from '../sandbox/turn-check';
import type { Protection } from '../../shared/agents/session-line';
import type { AgentStart } from './runner-protocol';

// Starts a session's agent in the sandbox, or without one where this machine has none.
//
// Only the machine may be the reason to go without. A refusal can also be about the project: a link in a
// worktree's place, a `.git` that leads elsewhere. An agent makes those, and starting anyway would give
// the next one the person's full rights. So the runner tries the sandbox once by itself, before it has
// started any agent, and a refusal counts as the machine's only when it is the one that try got.

export type StartedAgent = Pick<Exclude<SandboxStart, { refused: string }>, 'process' | 'ended'> & {
  protection: Protection;
  // None without a sandbox: such an agent has the person's full rights, and there is no outside.
  look?: TurnCheck['look'];
  release?: TurnCheck['release'];
  // Its way out of the sandbox, for a push. None without a sandbox, where git and gh work by themselves.
  door?: Door;
};
export type StartAgent = (start: Pick<AgentStart, 'sandbox' | 'program' | 'scope'>) => Promise<StartedAgent | { refused: string }>;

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

// The files node runs: the sandbox's thread, and the helpers on the agent's path.
type Files = { runtimeFile: string; helperFile: string };

export function agentStarter(folder: string, { runtimeFile, helperFile }: Files): { start: StartAgent; machineRefusal(): Promise<string | null> } {
  // A try that could not be made says nothing about the machine, so every refusal stands.
  const machine = machineRefusal(folder, runtimeFile).catch(() => null);
  const start: StartAgent = async ({ sandbox, program, scope }) => {
    const refusal = await machine;
    const door = sandbox.switches.sandbox && refusal === null ? await openDoor(sandbox, { own: folder, helperFile, runtimeFile }) : null;
    const started = await startInSandbox(door === null ? sandbox : { ...sandbox, helpers: door.folder, helperSettings: door.settings }, program, { runtimeFile, scope })
      .catch((error: unknown) => {
        door?.close();
        throw error;
      });
    if ('refused' in started) door?.close();
    else {
      const { process, ended } = started;
      const close = (): void => void door?.close();
      ended.then(close, close);
      const agent = { process, ended, ...(door !== null && { door }) };
      if (!started.isProtected) return { ...agent, protection: { isProtected: false, reason: started.reason } };
      return { ...agent, protection: { isProtected: true, notes: [...started.notes, ...door?.notes ?? []] }, look: started.look, release: started.release };
    }
    if (started.refused !== refusal) return started;
    const open = await startInSandbox({ ...sandbox, switches: { ...sandbox.switches, sandbox: false } }, program, { runtimeFile, scope });
    if ('refused' in open) return { refused: `${started.refused} ${open.refused}` };
    return { process: open.process, ended: open.ended, protection: { isProtected: false, reason: started.refused } };
  };
  return { start, machineRefusal: () => machine };
}
