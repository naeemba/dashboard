import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import type { AgentPick } from '../../shared/agents/agent-pick';
import type { AgentPanePush, Refused } from '../../shared/app/bridge';
import type { Channels } from '../app/channels';
import { cacheHome } from '../app/config-home';
import { isRefused } from '../actions/action';
import { agentActions } from '../actions/agent/agent-actions';
import { startPorts, writtenChoices, type AskAgent } from '../agents/profiles/machine-choice';
import { mainPurpose, namedAgent, runnerAgent } from '../agents/profiles/runner-agent';
import { pickedChoice, startChoice, unheldReason } from '../agents/profiles/start-choice';
import { RECIPES } from '../agents/recipes/recipes';
import { runProgram } from '../app/git';
import { isExecutableFile } from '../app/node-on-path';
import { agentsAtWork } from '../app/quit-question';
import { readOnce } from '../app/read-once';
import { realPath } from '../app/real-path';
import { MANAGER_FOLDER } from '../manager/manager-terminals';
import { launchPaneHost } from '../panes/pane-host-client';
import { failureText } from '../../shared/errors/failure';
import type { ScopeRequest, ScopedCommand } from '../processes/scope';
import { projectWorktreeRoots } from '../projects/projects-file';
import { recordsFile } from '../records/records-file';
import type { KeptRows, KeptValue } from '../records/state';
import { configFolder } from '../settings/settings-store';
import type { SessionReply, SessionRequest } from '../workers/session-cli';
import { prepareAsk, prepareLaunch, sessionSandbox, type Line } from './agent-launch';
import { agentLine } from '../line/agent-line';
import type { Job } from '../jobs/jobs';
import { sandboxedJob } from './job-sandbox';
import { agentPanes, type AgentPanePorts } from './agent-panes';
import { registerAgentChannels } from './agent-channels';
import { agentPlace, type AgentPlace } from './agent-place';
import { agentRequests } from './agent-requests';
import { agentStore } from './agent-store';
import { carry, withCarried } from './carried-chat';
import { offerRequests } from './offer-requests';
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
  // The `dashboard` command the panes run.
  command: string;
  database: DatabaseSync;
  sessionSocket: string;
  gitFolders: KeptRows;
  table: Channels;
  panes: KeptValue;
  // What the agents' line to the app keeps, and what is asked on it (app-agent-door.ts).
  line: KeptValue;
  asked(session: string, request: SessionRequest): Promise<SessionReply>;
  // The pages' panes changed.
  panesChanged(): void;
  // An agent runs in the pane that had not taken what the app has for it.
  agentUp(id: string): void;
  push(channel: string, id: string, push: AgentPanePush): void;
  // The person's new conversation in a pane (page-mains.ts).
  startAgain(id: string): Refused | null;
  // The turns of the agents in the panes, for whoever waits on them (session-requests.ts).
  turns: Pick<AgentPanePorts, 'notify' | 'turnOver' | 'typedBefore' | 'atRest' | 'ended'>;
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
  const runnerEntry = path.join(buildFolder, 'runner-entry.mjs');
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
    launch: (socket) => launchPaneHost(process.env.SHELL, runnerEntry, socket, home),
  });
  const managerFolder = realPath(MANAGER_FOLDER);
  const known = (): string[] => [...new Set([...ports.projects(), ...store.sessions().map(({ project }) => project)].map(realPath))].filter((project) => project !== managerFolder);
  const roots = (project: string): string[] => projectWorktreeRoots(project).map(realPath);
  const stores = readOnce(() => packageStores(home));

  const environment = async () => ({ ...process.env, PATH: await ports.searchPath() });
  const machine = async (): Promise<MachineFacts> => ({
    // The second has the settings and the app's own keys.
    appFolders: [userData, configFolder(process.env, home), path.dirname(ports.sessionSocket), ...recordsFiles(recordsFile(userData, home, process.platform))],
    agentFolders: [managerFolder, ...known().flatMap((project) => [project, ...roots(project)])],
    packageStores: await stores(),
    cacheFolder: path.join(cacheHome(process.env, home), 'dashboard', 'agents'),
    runnerFolder: folder,
    environment: await environment(),
  });

  const place = (at: string): AgentPlace | Refused => agentPlace(realPath(at), { projects: known(), worktreeRoots: roots, managerFolder });
  const projectOf = {
    folder(at: string): string | undefined {
      const placed = place(at);
      return isRefused(placed) ? undefined : placed.project;
    },
    session: (id: string): string | undefined => store.session(id)?.project,
  };
  const line = agentLine({
    kept: ports.line, version, holds: (session) => panes.keeps(session), answer: ports.asked,
    failed: (error) => tell({ title: 'Agents in the sandbox cannot reach this app', description: `No address on this machine could be opened for them: ${failureText(error)}` }),
  });
  // One in no pane has nobody's screen to act for, and nowhere to get an answer.
  const lineOf = async (session: string): Promise<Line> => (panes.keeps(session) ? line.for(session) : null);
  const launchPorts = {
    recipes: RECIPES, machine, gitFolder: (project: string) => projectGitFolder(project, ports.gitFolders), isExecutable: isExecutableFile, command: ports.command,
  };
  const offerFolder = path.join(cacheHome(process.env, home), 'dashboard', 'agent-offer');
  const askAgent: AskAgent = async (recipe, model, sandbox) => {
    try {
      mkdirSync(offerFolder, { recursive: true });
      const asked = await prepareAsk(recipe, { model, sandbox, folder: offerFolder }, launchPorts);
      return isRefused(asked) ? asked : await runners.ask(asked);
    } catch (error: unknown) {
      return { refused: `${recipe.name} cannot start: ${failureText(error)}` };
    }
  };
  const actions = agentActions({
    runners, store, newId: randomUUID, place,
    choose: async ({ project }, purpose, dispatch) => startChoice({ purpose, dispatch }, writtenChoices(project), startPorts(await ports.searchPath(), askAgent)),
    chooseAs: async ({ project }, purpose, pick, before) => pickedChoice(purpose, pick, before, writtenChoices(project), startPorts(await ports.searchPath(), askAgent)),
    carry: (session, before) => carry(folder, session, { ...before, agent: RECIPES.find(({ id }) => id === before.agent)?.name ?? before.agent, lines: store.lines(before.id, 0) }),
    prepare: async (session, setup, at) => {
      const launch = await prepareLaunch(setup, at, await lineOf(session), { ...launchPorts, scoped: ports.scoped });
      return isRefused(launch) ? launch : withCarried(launch, folder, session);
    },
  });

  // Who runs the main or the workers of the project in the folder, or the manager; null for the Claude screen, and
  // refused for nobody.
  const agentFor = (purpose: 'main' | 'manager' | 'worker', project: string): AgentPick | Refused | null =>
    runnerAgent(purpose, writtenChoices(purpose === 'manager' ? null : project), RECIPES, process.platform);
  const mainAgent = (slot: number, project: string): AgentPick | Refused | null => agentFor(mainPurpose(slot), project);
  const panes = agentPanes({
    kept: ports.panes, store, actions, ready: runners.ready, newId: randomUUID, changed: ports.panesChanged, agentUp: ports.agentUp, push: (id, push) => ports.push('agent-pane:push', id, push),
    mainAgent, ...ports.turns,
  });
  registerAgentChannels(ports.table, actions, { ...panes, startAgain: ports.startAgain }, (folder) => store.prompts(projectOf.folder(folder) ?? folder));

  return {
    panes,
    mainAgent,
    // `named` is an agent a column of the board names in place of the project's own.
    workerAgent(project: string, named?: string): string | Refused | null {
      const agent = agentFor('worker', project);
      const ruled = agent === null || isRefused(agent) ? agent : agent.agent;
      return named === undefined ? ruled : namedAgent(named, ruled, RECIPES, process.platform);
    },
    // Why a worker started there now would not be held in the sandbox, or null when it would; refused when
    // none can start. What cannot be asked counts as not held.
    async sandboxRefusal(project: string, pick?: AgentPick): Promise<string | Refused | null> {
      try {
        return await runners.machineRefusal() ?? await unheldReason({ purpose: 'worker' }, writtenChoices(project), startPorts(await ports.searchPath(), askAgent), pick);
      } catch (error: unknown) {
        return failureText(error);
      }
    },
    ask: askAgent,
    machineRefusal: runners.machineRefusal,
    session: store.session,
    // What a job of one of them runs as (jobs/job-runner.ts).
    sandboxedJob: (job: Pick<Job, 'session' | 'folder' | 'command'>, file: string) => sandboxedJob({
      entry: runnerEntry, session: store.session, place, environment,
      async sandboxOf(session, setup, at) {
        const prepared = await sessionSandbox(setup, at, await lineOf(session), launchPorts);
        return isRefused(prepared) ? prepared : prepared.sandbox;
      },
    }, job, file),
    // The doors of the `agent` and `profile` commands on the session socket.
    requests: (otherwise: (request: SessionRequest) => Promise<SessionReply>) => agentRequests(actions, projectOf, offerRequests(askAgent, otherwise)),
    // How many are at work or wait for the person, for the quit's question.
    running: () => agentsAtWork(store.sessions(), runners.holds),
    stopAll: runners.stopAll,
    leave(): void {
      line.close();
      runners.leave();
    },
  };
}
