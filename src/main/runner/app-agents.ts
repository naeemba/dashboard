import { randomUUID } from 'node:crypto';
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import type { AgentPanePush, PaneMark, Refused } from '../../shared/app/bridge';
import type { Channels } from '../app/channels';
import { cacheHome } from '../app/config-home';
import { isRefused } from '../actions/action';
import { agentActions } from '../actions/agent/agent-actions';
import { startPorts, writtenChoices } from '../agents/profiles/machine-choice';
import { startChoice } from '../agents/profiles/start-choice';
import { RECIPES } from '../agents/recipes/recipes';
import { runProgram } from '../app/git';
import { isExecutableFile } from '../app/node-on-path';
import { agentsAtWork } from '../app/quit-question';
import { readOnce } from '../app/read-once';
import { realPath } from '../app/real-path';
import { MANAGER_FOLDER } from '../manager/manager-terminals';
import { paneCommands } from '../command/pane-environment';
import { launchPaneHost } from '../panes/pane-host-client';
import type { ScopeRequest, ScopedCommand } from '../processes/scope';
import { projectWorktreeRoots } from '../projects/projects-file';
import { recordsFile } from '../records/records-file';
import type { KeptRows, KeptValue } from '../records/state';
import { configFolder } from '../settings/settings-store';
import type { SessionReply, SessionRequest } from '../workers/session-cli';
import { prepareLaunch } from './agent-launch';
import { agentPanes } from './agent-panes';
import { registerAgentChannels } from './agent-channels';
import { agentPlace, type AgentPlace } from './agent-place';
import { agentRequests } from './agent-requests';
import { agentStore } from './agent-store';
import type { MachineFacts } from './agent-request';
import { foundOnBar } from './found-on-bar';
import { projectGitFolder } from './project-git-folder';
import { agentRunners } from './runner-client';
import { runnerFolder, runnerSocket } from './runner-protocol';

// The app's agents over ACP with their real ports, out of core.ts: where the runner's program is, what
// this machine has, and which folders are the app's own.

type AppAgentsPorts = {
  version: string;
  userData: string;
  home: string;
  buildFolder: string;
  database: DatabaseSync;
  sessionSocket: string;
  gitFolders: KeptRows;
  table: Channels;
  panes: KeptValue;
  // The pages' panes changed.
  panesChanged(): void;
  // An agent runs in the pane that had not taken what the app has for it.
  agentUp(id: string): void;
  push(channel: string, id: string, push: AgentPanePush | PaneMark): void;
  // Every project the app knows, open or not.
  projects(): string[];
  searchPath(): Promise<string>;
  scoped(request: ScopeRequest): Promise<ScopedCommand>;
  warn(message: string): void;
  // A line on the status bar.
  say(message: string): void;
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
  const onBar = foundOnBar(ports.say);
  const tell = ({ title, description }: { title: string; description: string }): void => {
    warn(`${title}. ${description}`);
    onBar(title);
  };
  const store = agentStore(database, ({ folder: at }, { title, description = '' }) => tell({ title, description: `In ${at}. ${description}` }), {
    said: (session, lines) => panes.said(session, lines), interrupted: (session) => panes.interrupted(session),
  });
  const runners = agentRunners({
    folder, socket: runnerSocket(process.platform, userData, version), store, warn, tell,
    launch: (socket) => launchPaneHost(process.env.SHELL, path.join(buildFolder, 'runner-entry.mjs'), socket, home),
  });
  const managerFolder = realPath(MANAGER_FOLDER);
  const known = (): string[] => [...new Set([...ports.projects(), ...store.sessions().map(({ project }) => project)].map(realPath))].filter((project) => project !== managerFolder);
  const roots = (project: string): string[] => projectWorktreeRoots(project).map(realPath);
  const stores = readOnce(() => packageStores(home));

  const machine = async (): Promise<MachineFacts> => ({
    // The second has the settings and the app's own keys.
    appFolders: [userData, configFolder(process.env, home), path.dirname(ports.sessionSocket), ...recordsFiles(recordsFile(userData, home, process.platform))],
    agentFolders: [managerFolder, ...known().flatMap((project) => [project, ...roots(project)])],
    packageStores: await stores(),
    cacheFolder: path.join(cacheHome(process.env, home), 'dashboard', 'agents'),
    runnerFolder: folder,
    environment: { ...process.env, PATH: await ports.searchPath() },
  });

  const place = (at: string): AgentPlace | Refused => agentPlace(realPath(at), { projects: known(), worktreeRoots: roots, managerFolder });
  const projectOf = {
    folder(at: string): string | undefined {
      const placed = place(at);
      return isRefused(placed) ? undefined : placed.project;
    },
    session: (id: string): string | undefined => store.session(id)?.project,
  };
  const actions = agentActions({
    runners, store, newId: randomUUID, place,
    // The role is the purpose.
    choose: async ({ project, role }, dispatch) => startChoice({ purpose: role.role, dispatch }, writtenChoices(project), startPorts(await ports.searchPath())),
    prepare: (setup, place) => prepareLaunch(setup, place, {
      recipes: RECIPES, machine, gitFolder: (project) => projectGitFolder(project, ports.gitFolders), isExecutable: isExecutableFile, scoped: ports.scoped,
      // The build's own: the copy the panes run is in a folder no agent sees.
      command: paneCommands(buildFolder).dashboard,
    }),
  });

  const panes = agentPanes({
    kept: ports.panes, store, actions, ready: runners.ready, newId: randomUUID, changed: ports.panesChanged, agentUp: ports.agentUp, push: (id, push) => ports.push('agent-pane:push', id, push),
    mark: (id, state) => ports.push('pane:mark', id, state),
  });
  registerAgentChannels(ports.table, actions, panes, (folder) => store.prompts(projectOf.folder(folder) ?? folder));

  return {
    panes,
    // The `agent` command's door on the session socket.
    requests: (otherwise: (request: SessionRequest) => Promise<SessionReply>) => agentRequests(actions, projectOf, otherwise),
    // How many are at work or wait for the person, for the quit's question.
    running: () => agentsAtWork(store.sessions(), runners.holds),
    stopAll: runners.stopAll,
    leave: runners.leave,
  };
}
