import { homedir } from 'node:os';
import path from 'node:path';
import { outsideSession, type AgentRecipe } from '../agents/recipes/recipe';
import type { PermissionLevel } from '../agents/profiles/profile';
import { wholePath } from '../app/whole-path';
import { FIRST_SWITCHES, type SandboxRequest, type SandboxRole, type SandboxSwitches, type SettingsPath } from '../sandbox/sandbox-request';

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

function agentEnvironment(environment: MachineFacts['environment'], recipe: AgentRecipe, recipes: readonly AgentRecipe[]): Record<string, string> {
  const own = Object.entries(outsideSession(environment, recipes)).filter((entry): entry is [string, string] => entry[1] !== undefined && !OF_THE_APP.test(entry[0]));
  return { ...Object.fromEntries(own), ...recipe.variables };
}

export function agentRequest(
  { recipe, recipes, role, level, switches, gitFolder, cacheName }: { recipe: AgentRecipe; recipes: readonly AgentRecipe[]; role: SandboxRole; level: PermissionLevel; switches: Partial<SandboxSwitches>; gitFolder: string | null; cacheName: string },
  machine: MachineFacts,
): SandboxRequest {
  const isOfThePerson = ({ path: name }: { path: string }): boolean => wholePath(name, homedir()) !== undefined;
  // A file an agent writes itself is no need of another.
  const asNeeded = (one: SettingsPath): SettingsPath => (one.kind === 'folder' || recipe.closed.includes(one) ? one : { ...one, needed: undefined });
  return {
    ...role,
    gitFolder,
    agentFolders: machine.agentFolders,
    readOnly: level === 'read-only',
    recipe: {
      folders: recipe.folders,
      held: recipe.held,
      settings: recipe.closed.filter(isOfThePerson),
      // Every agent's, not this one's alone: what it writes for another runs when the person starts that one.
      projectSettings: recipes.flatMap(({ closed }) => closed).filter((one) => !isOfThePerson(one)).map(asNeeded),
    },
    switches: { ...FIRST_SWITCHES, ...switches },
    moreFolders: machine.packageStores,
    appFolders: machine.appFolders,
    cacheFolder: path.join(machine.cacheFolder, cacheName),
    recordsFolder: machine.runnerFolder,
    environment: agentEnvironment(machine.environment, recipe, recipes),
  };
}
