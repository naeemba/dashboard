import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { afterAll, describe } from 'vitest';
import { git } from '../board/create-task-git-fixture';
import { FIRST_SWITCHES, type SandboxRequest, type SandboxRole, type SandboxSwitches } from './sandbox-request';
import { startInSandbox, type SandboxStart } from './start-in-sandbox';

// Real starts in throwaway repositories. Not a .test.ts, so vitest runs it only through the files that
// import it.

export const NO_SCOPE = { file: '', args: [], unit: null };
const RUNTIME_FILE = path.join(import.meta.dirname, 'sandbox-runtime-worker.mts');

// Why no sandbox can start here, or null. A skipped suite prints it in its name.
export function missingForSandbox(): string | null {
  if (process.platform !== 'linux') return `tried on Linux only, this is ${process.platform}`;
  for (const tool of ['socat', 'rg']) if (spawnSync(tool, ['--version']).error) return `${tool} is not installed`;
  const probe = spawnSync('bwrap', ['--ro-bind', '/', '/', '--unshare-user', '--unshare-pid', '--proc', '/proc', 'true'], { encoding: 'utf8' });
  if (probe.error) return 'bubblewrap is not installed';
  return probe.status === 0 ? null : `bubblewrap cannot start: ${probe.stderr.trim()}`;
}

// A suite of real starts, or its name with why it is skipped.
export function describeInSandbox(name: string, body: () => void, missing: string | null = missingForSandbox()): void {
  // Side by side, since each test has a world of its own.
  describe.skipIf(missing !== null)(missing === null ? name : `${name} (skipped: ${missing})`, { concurrent: true, timeout: 60_000 }, body);
}

const worlds: string[] = [];
afterAll(() => {
  for (const world of worlds.splice(0)) rmSync(world, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
});

// Not under the system's temporary folder, which an open switch lets every agent write: a refusal has to
// be seen in a place that is closed for no other reason.
export function newWorld(): string {
  const world = path.resolve('node_modules', '.sandbox-tests', `${process.pid}-${performance.now()}`);
  mkdirSync(world, { recursive: true });
  worlds.push(world);
  return world;
}

export type World = {
  base: string; home: string; project: string; worktree: string; otherWorktree: string; otherProject: string; remote: string;
  request: (role: 'worker' | 'main' | 'manager', switches?: Partial<SandboxSwitches>, more?: Partial<Omit<SandboxRequest, 'role'>>) => SandboxRequest;
};

export function write(file: string, text: string): void {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, text);
}

export function addWorktree(project: string, branch: string, folder: string): void {
  git(project, 'worktree', 'add', '--quiet', '-b', branch, folder);
}

// A person's machine in one folder: a home with an agent's folder and a key, a project with a remote and
// two worktrees, and another project.
export function makeWorld(): World {
  const base = newWorld();
  const at = (...parts: string[]): string => path.join(base, ...parts);
  const [home, project, worktree, otherWorktree, otherProject, remote] = ['home', 'project', 'one', 'two', 'other', 'remote.git'].map((name) => at(name));
  write(path.join(home, '.agent/settings.json'), '{}\n');
  write(path.join(home, '.ssh/id_test'), 'the key\n');
  write(path.join(otherProject, 'README.md'), 'other\n');
  git(base, 'init', '--quiet', '--bare', '-b', 'main', remote);
  git(base, 'clone', '--quiet', remote, project);
  git(project, 'checkout', '--quiet', '-b', 'main');
  write(path.join(project, 'README.md'), 'one\n');
  git(project, 'add', '.');
  git(project, 'commit', '--quiet', '-m', 'start');
  git(project, 'push', '--quiet', '-u', 'origin', 'main');
  // The plan's sparse checkout turns this on, and with it `git config --worktree` reads one more file.
  git(project, 'config', 'extensions.worktreeConfig', 'true');
  addWorktree(project, 'one', worktree);
  addWorktree(project, 'two', otherWorktree);

  const request: World['request'] = (role, switches = {}, more = {}) => {
    const place: SandboxRole = role === 'worker' ? { role, worktree } : role === 'main' ? { role, project } : { role, folder: at('manager') };
    return {
      ...place,
      recipe: {
        folders: ['~/.agent'],
        settings: [{ path: '~/.agent/settings.json', kind: 'file', text: '{}\n' }, { path: '~/.agent/hooks', kind: 'folder' }],
        projectSettings: [{ path: '.agent', kind: 'folder' }, { path: '.agent.json', kind: 'file', text: '{}\n' }],
      },
      switches: { ...FIRST_SWITCHES, ...switches },
      gitFolder: path.join(project, '.git'),
      agentFolders: [],
      moreFolders: [],
      appFolders: [at('app')],
      cacheFolder: at('cache'),
      recordsFolder: at('records'),
      environment: { ...(process.env as Record<string, string>), HOME: home },
      ...more,
    };
  };
  write(at('app/records'), 'the app\n');
  mkdirSync(at('manager'));
  return { base, home, project, worktree, otherWorktree, otherProject, remote, request };
}

export type Running = Exclude<SandboxStart, { refused: string }>;

export async function start(world: World, request: SandboxRequest, program: string, ...programArguments: string[]): Promise<Running> {
  const started = await startInSandbox(request, { program, programArguments }, { runtimeFile: RUNTIME_FILE, home: world.home, scope: NO_SCOPE });
  if ('refused' in started) throw new Error(started.refused);
  return started;
}

// Runs each named command in one start and answers which of them worked: a start costs more than a command.
export async function tried<Name extends string>(world: World, request: SandboxRequest, commands: Record<Name, string>): Promise<Record<Name, boolean>> {
  const names = Object.keys(commands) as Name[];
  const { output } = await ran(world, request, names.map((name) => `( ${commands[name]} ) >/dev/null 2>&1 && echo "worked ${name}"`).join('\n'));
  const worked = new Set(output.split('\n'));
  return Object.fromEntries(names.map((name) => [name, worked.has(`worked ${name}`)])) as Record<Name, boolean>;
}

// Its errors go down the same pipe as the rest: two pipes have no order between them, so a test that reads
// one after the other would fail now and then.
export async function ran(world: World, request: SandboxRequest, script: string): Promise<{ output: string; code: number | null; notes: string[] }> {
  const started = await start(world, request, 'sh', '-c', `exec 2>&1\n${script}`);
  let output = '';
  for (const stream of [started.process.stdout, started.process.stderr]) stream?.on('data', (chunk: Buffer) => { output += chunk.toString(); });
  const { code } = await started.ended;
  return { output, code, notes: started.notes };
}
