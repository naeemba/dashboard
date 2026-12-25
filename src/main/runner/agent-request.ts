import { homedir } from 'node:os';
import path from 'node:path';
import type { AgentRecipe } from '../agents/recipes/recipe';
import { wholePath } from '../app/whole-path';
import { FIRST_SWITCHES, type SandboxRequest, type SandboxRole } from '../sandbox/sandbox-request';
import type { PermissionLevel } from './runner-protocol';

// What a session's agent may do, from its recipe, its place and its level: the request the sandbox takes
// (docs/sandbox/README.md). Everything the runner has to know is in it.

// What only the app knows of this machine.
export type MachineFacts = {
  // The app's own, which no agent sees: its state, its records, its settings and its keys.
  appFolders: string[];
  // Where agents of any project may write.
  agentFolders: string[];
  // Where package managers keep what they fetched.
  packageStores: string[];
  // One for each project is made in it.
  cacheFolder: string;
  runnerFolder: string;
  // The app's own environment, with the login shell's PATH.
  environment: Record<string, string | undefined>;
};

// What the app and Electron set for their own programs, there when the app was started from a pane.
const OF_THE_APP = /^(DASHBOARD|ELECTRON)_/;

function agentEnvironment(environment: MachineFacts['environment'], recipe: Pick<AgentRecipe, 'variables' | 'sessionVariables'>): Record<string, string> {
  // Without the mark they are the person's own: a sign-in or a provider can be named the same way.
  const { marker, names } = recipe.sessionVariables;
  const isForeign = (name: string): boolean => OF_THE_APP.test(name) || (environment[marker] !== undefined && names.test(name));
  const own = Object.entries(environment).filter((entry): entry is [string, string] => entry[1] !== undefined && !isForeign(entry[0]));
  return { ...Object.fromEntries(own), ...recipe.variables };
}

export function agentRequest(
  { recipe, role, level, gitFolder, cacheName }: { recipe: AgentRecipe; role: SandboxRole; level: PermissionLevel; gitFolder: string | null; cacheName: string },
  machine: MachineFacts,
): SandboxRequest {
  const isOfThePerson = ({ path: name }: { path: string }): boolean => wholePath(name, homedir()) !== undefined;
  return {
    ...role,
    gitFolder,
    agentFolders: machine.agentFolders,
    readOnly: level === 'read-only',
    recipe: { folders: recipe.folders, settings: recipe.closed.filter(isOfThePerson), projectSettings: recipe.closed.filter((one) => !isOfThePerson(one)) },
    switches: FIRST_SWITCHES,
    moreFolders: machine.packageStores,
    appFolders: machine.appFolders,
    cacheFolder: path.join(machine.cacheFolder, cacheName),
    recordsFolder: machine.runnerFolder,
    environment: agentEnvironment(machine.environment, recipe),
  };
}
