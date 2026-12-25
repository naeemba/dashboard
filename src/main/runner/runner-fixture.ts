import { spawn, type ChildProcess } from 'node:child_process';
import { builtinModules } from 'node:module';
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { build } from 'vite';
import { afterAll } from 'vitest';
import type { AgentRecord } from '../../shared/agents/agent-record';
import { until } from '../../shared/testing/until';
import { openRecords } from '../records/open-records';
import { NO_SCOPE } from '../sandbox/sandbox-fixture';
import { FIRST_SWITCHES } from '../sandbox/sandbox-request';
import { temporaryFolder } from '../testing/temporary-folder';
import { agentStore, type AgentStore, type StoredSession } from './agent-store';
import { agentRunners, type AgentRunners } from './runner-client';
import { runnerFolder, runnerSocket, type AgentStart } from './runner-protocol';
import { spoolFolder, type SpoolLine } from './spool';

// The runner as the app starts it, in a process of its own from its real bundle, with the stand-in agent
// in another. Not a .test.ts, so vitest runs it only through the files that import it.

const repository = path.resolve(import.meta.dirname, '../../..');
const STAND_IN = path.join(repository, 'src/main/testing/stand-in-agent.ts');
// What an agent runs as: one that says which version it speaks and nothing after that, and one that asks
// something while it opens a session.
const standIn = (...words: string[]) => ({ program: process.execPath, programArguments: [STAND_IN, ...words] });
export const silentAfterGreeting = standIn('2', JSON.stringify({ protocolVersion: 2, info: { name: 'silent', version: '1' }, capabilities: {} }));
export const asksWhileOpening = standIn('2', 'asks');
const NODE_MODULES = new Set(builtinModules);

// Forge makes them with these two files. It adds only what stays outside a bundle for node.
export async function buildRunner(): Promise<string> {
  const outDir = temporaryFolder('runner-build-');
  for (const configFile of ['vite.runner.config.ts', 'vite.sandbox-runtime.config.ts']) {
    await build({
      configFile: path.join(repository, configFile), root: repository, logLevel: 'error',
      // As Forge resolves a package: its files for node, which can be others than the ones for a browser.
      resolve: { conditions: ['node'], mainFields: ['module', 'jsnext:main', 'jsnext'] },
      build: { outDir, emptyOutDir: false, target: 'node22', rolldownOptions: { external: (name) => name.startsWith('node:') || NODE_MODULES.has(name) } },
    });
  }
  return path.join(outDir, 'runner-entry.mjs');
}

export type App = AgentRunners & { store: AgentStore; warnings: string[]; found: string[] };
export type Machine = {
  userData: string;
  project: string;
  database: DatabaseSync;
  // Each runner started, the latest last.
  processes: ChildProcess[];
  // The app opened, of this build. Leave it before the next one opens.
  app(build?: string): App;
  start(session: string, changes?: Partial<AgentStart>, protocol?: 1 | 2): AgentStart;
};

const machines: Machine[] = [];
const apps: App[] = [];
afterAll(() => {
  for (const app of apps.splice(0)) app.leave();
  // The runner's own group: an agent without a sandbox is in it.
  for (const { processes, database } of machines.splice(0)) {
    for (const { pid } of processes) try { process.kill(-(pid ?? NaN), 'SIGKILL'); } catch { /* It is gone. */ }
    database.close();
  }
});

export function machine(entry: string, { finishLimitMs, openLimitMs, environment }: { finishLimitMs?: number; openLimitMs?: number; environment?: NodeJS.ProcessEnv } = {}): Machine {
  const userData = temporaryFolder('runner-');
  const project = temporaryFolder('project-');
  const database = openRecords(path.join(userData, 'dashboard.sqlite'), () => undefined);
  const processes: ChildProcess[] = [];
  const made: Machine = {
    userData, project, database, processes,
    app(version = 'one') {
      const found: string[] = [];
      const store = agentStore(database, (_, { title }) => found.push(title));
      const warnings: string[] = [];
      const runners = agentRunners({
        folder: runnerFolder(userData), socket: runnerSocket(process.platform, userData, version), store, warn: (message) => warnings.push(message), tell: ({ title }) => found.push(title),
        launch(socket) {
          const child = spawn(process.execPath, [entry, socket, ...[finishLimitMs, openLimitMs].filter((limit) => limit !== undefined).map(String)], { detached: true, stdio: ['ignore', 'ignore', 'inherit'], env: environment ?? process.env });
          child.unref();
          processes.push(child);
        },
      });
      const opened = Object.assign(runners, { store, warnings, found });
      apps.push(opened);
      return opened;
    },
    start: (session, changes = {}, protocol = 2) => ({
      session, after: 0, agent: 'stand-in', project, level: 'ask', model: null, effort: null, options: {}, meta: {},
      program: standIn(String(protocol)),
      scope: NO_SCOPE,
      sandbox: {
        role: 'main', project, gitFolder: null, agentFolders: [], moreFolders: [], appFolders: [userData],
        recipe: { folders: [], settings: [], projectSettings: [] }, switches: { ...FIRST_SWITCHES, sandbox: false },
        cacheFolder: path.join(project, '.cache'), recordsFolder: runnerFolder(userData), environment: process.env as Record<string, string>,
      },
      ...changes,
    }),
  };
  machines.push(made);
  return made;
}

export const text = (words: string) => [{ type: 'text' as const, text: words }];

export const recordsOf = (app: App, session: string): AgentRecord[] =>
  app.store.lines(session, 0).flatMap((line) => (line.kind === 'event' ? [line.record] : []));

// What the agent wrote, its pieces put together.
export const saidIn = (app: App, session: string): string =>
  recordsOf(app, session).flatMap((record) => (record.kind === 'message' && record.who === 'agent' ? [...record.content ?? [], ...record.append ?? []] : []))
    .map((content) => (content.type === 'text' ? content.text : '')).join('');

// Each line there once, with none left out.
export const isWhole = (lines: SpoolLine[]): boolean => lines.every(({ order }, index) => order === index + 1);

export async function stateIs(app: App, session: string, state: StoredSession['state']): Promise<StoredSession> {
  await until(() => app.store.session(session)?.state === state);
  return app.store.session(session) as StoredSession;
}

// A turn has begun, which may be over by now: the state alone can go by unseen.
export const hasBegun = (app: App, session: string): Promise<true> =>
  until(() => recordsOf(app, session).some((record) => record.kind === 'state' && record.state === 'running'));

export const hasSaid = (app: App, session: string, words: string): Promise<true> => until(() => saidIn(app, session).includes(words));

// The runner and all it held are gone, by itself.
export const exited = (child: ChildProcess): Promise<true> => until(() => child.exitCode !== null || child.signalCode !== null);

export function spoolsIn(userData: string): string[] {
  const folder = spoolFolder(runnerFolder(userData));
  return existsSync(folder) ? readdirSync(folder) : [];
}
