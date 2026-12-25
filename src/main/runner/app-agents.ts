import { randomUUID } from 'node:crypto';
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { cacheHome } from '../app/config-home';
import { agentActions } from '../actions/agent/agent-actions';
import { claude } from '../agents/recipes/claude';
import { runProgram } from '../app/git';
import { isExecutableFile } from '../app/node-on-path';
import { realPath } from '../app/real-path';
import { MANAGER_FOLDER } from '../manager/manager-terminals';
import { launchPaneHost } from '../panes/pane-host-client';
import type { ScopeRequest, ScopedCommand } from '../processes/scope';
import { projectWorktreeRoots } from '../projects/projects-file';
import { recordsFile } from '../records/records-file';
import type { KeptRows } from '../records/state';
import { configFolder } from '../settings/settings-store';
import { prepareLaunch } from './agent-launch';
import { agentPlace } from './agent-place';
import { agentStore } from './agent-store';
import type { MachineFacts } from './agent-request';
import { projectGitFolder } from './project-git-folder';
import { agentRunners } from './runner-client';
import { runnerFolder, runnerSocket } from './runner-protocol';

// The app's agents over ACP with their real ports, out of core.ts: where the runner's program is, what
// this machine has, and which folders are the app's own.

export type AppAgentsPorts = {
  version: string;
  userData: string;
  home: string;
  buildFolder: string;
  database: DatabaseSync;
  sessionSocket: string;
  gitFolders: KeptRows;
  // Every project the app knows, open or not.
  projects(): string[];
  searchPath(): Promise<string>;
  scoped(request: ScopeRequest): Promise<ScopedCommand>;
  warn(message: string): void;
};

const STORE_ANSWER_MS = 10_000;

// Asked in the home folder: in a project, its own `.npmrc` could name any folder of the person's.
async function packageStores(home: string): Promise<string[]> {
  const pnpm = await runProgram('pnpm', ['store', 'path'], home, { timeout: STORE_ANSWER_MS }).then((output) => output.trim(), () => '');
  return [pnpm, path.join(home, '.npm', '_cacache')].filter((folder) => path.isAbsolute(folder) && existsSync(folder));
}

// The records, what SQLite keeps beside them, and the copies from before a change of layout.
function recordsFiles(file: string): string[] {
  return readdirSync(path.dirname(file)).filter((name) => name.startsWith(path.basename(file))).map((name) => path.join(path.dirname(file), name));
}

export function appAgents(ports: AppAgentsPorts) {
  const { version, userData, home, buildFolder, database, warn } = ports;
  const folder = runnerFolder(userData);
  const store = agentStore(database);
  const runners = agentRunners({
    folder, socket: runnerSocket(process.platform, userData, version), store, warn,
    launch: (socket) => launchPaneHost(process.env.SHELL, path.join(buildFolder, 'runner-entry.mjs'), socket, home),
  });
  const managerFolder = realPath(MANAGER_FOLDER);
  const known = (): string[] => [...new Set([...ports.projects(), ...store.sessions().map(({ project }) => project)].map(realPath))].filter((project) => project !== managerFolder);
  const roots = (project: string): string[] => projectWorktreeRoots(project).map(realPath);
  let stores: Promise<string[]> | undefined;

  const machine = async (): Promise<MachineFacts> => ({
    // The second has the settings and the app's own keys.
    appFolders: [userData, configFolder(process.env, home), path.dirname(ports.sessionSocket), ...recordsFiles(recordsFile(userData, home, process.platform))],
    agentFolders: [managerFolder, ...known().flatMap((project) => [project, ...roots(project)])],
    packageStores: await (stores ??= packageStores(home)),
    cacheFolder: path.join(cacheHome(process.env, home), 'dashboard', 'agents'),
    runnerFolder: folder,
    environment: { ...process.env, PATH: await ports.searchPath() },
  });

  return {
    actions: agentActions({
      runners, store, newId: randomUUID,
      place: (place) => agentPlace(realPath(place), { projects: known(), worktreeRoots: roots, managerFolder }),
      prepare: (agent, place, level) => prepareLaunch(agent, place, level, {
        recipes: [claude], machine, gitFolder: (project) => projectGitFolder(project, ports.gitFolders), isExecutable: isExecutableFile, scoped: ports.scoped,
      }),
    }),
    // How many are at work or wait for the person, for the quit's question.
    running: () => store.sessions().filter(({ id, state }) => runners.holds(id) && (state === 'running' || state === 'needs-you')).length,
    stopAll: runners.stopAll,
    leave: runners.leave,
  };
}
