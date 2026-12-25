import { execFile, execFileSync } from 'node:child_process';
import { chmodSync, readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { afterAll } from 'vitest';
import { git } from '../board/create-task-git-fixture';
import type { SandboxRequest, SandboxSwitches } from '../sandbox/sandbox-request';
import { makeWorld, newWorld, ran, write, type World } from '../sandbox/sandbox-fixture';
import { bundleForNode } from '../testing/bundle-for-node';
import { temporaryFolder } from '../testing/temporary-folder';
import { openDoor, type Door } from './door';
import type { AgentPorts } from './person-asked';

// An agent's shell in the real sandbox with a real door, against a forge on this machine: an `ssh` that needs
// the person's key and a git server over http that needs their password. Not a .test.ts, so vitest runs it only
// through the files that import it.

const repository = path.resolve(import.meta.dirname, '../../..');
const RUNTIME_FILE = path.join(repository, 'src/main/sandbox/sandbox-runtime-worker.mts');

export async function buildHelper(): Promise<string> {
  // An update's sandbox has a /tmp of its own, and runs the helper too.
  const outDir = newWorld();
  await bundleForNode(['vite.agent-helper.config.ts'], outDir);
  return path.join(outDir, 'agent-helper-cli-entry.js');
}

export const COMMIT = 'echo two > two.txt && git add two.txt && git commit -q -m two';
export const SSH_ADDRESS = 'git@forge.test:owner/project.git';

export const script = (file: string, text: string): void => {
  write(file, `#!/bin/sh\n${text}`);
  chmodSync(file, 0o755);
};

export type ForgeWorld = World & { sshCalls(): string[]; programs: string };

// The world of the sandbox's tests, with its remote behind ssh, and what addForgeRepository adds.
export function makeForgeWorld(): ForgeWorld {
  const world = makeWorld();
  const programs = path.join(world.base, 'programs');
  const log = path.join(world.base, 'ssh.log');
  write(log, '');
  // Its last word is the command, as ssh gets it.
  script(path.join(programs, 'ssh'), `cat ${world.home}/.ssh/id_test >/dev/null || { echo 'Permission denied (publickey).' >&2; exit 255; }
echo "$*" >> ${log}
for last do :; done
name=\${last##*/}; name=\${name%\\'}
[ "$name" = project.git ] && exec \${last%% *} ${world.remote}
exec \${last%% *} ${world.base}/owner/$name
`);
  write(path.join(world.home, '.gitconfig'), `[user]\n\tname = person\n\temail = person@example.com\n[core]\n\tsshCommand = ${path.join(programs, 'ssh')}\n`);
  git(world.project, 'remote', 'set-url', 'origin', SSH_ADDRESS);
  return { ...world, programs, sshCalls: () => readFileSync(log, 'utf8').split('\n').filter(Boolean) };
}

// Another repository of the person's on the same forge, with one commit.
export function addForgeRepository({ base }: World, name: string): string {
  const repository = path.join(base, `owner/${name}.git`);
  git(base, 'init', '--quiet', '--bare', '-b', 'main', repository);
  git(repository, 'config', 'http.receivepack', 'true');
  const checkout = path.join(base, `owner/${name}`);
  git(base, 'clone', '--quiet', repository, checkout);
  git(checkout, 'commit', '--quiet', '--allow-empty', '-m', `start of ${name}`);
  git(checkout, 'push', '--quiet', 'origin', 'HEAD:main');
  return repository;
}

const servers: Server[] = [];
afterAll(() => { for (const server of servers.splice(0)) server.close(); });

// The same remote over http, for whoever has the password. Answers its address.
export async function serveOverHttp({ base, home, remote }: World): Promise<string> {
  git(remote, 'config', 'http.receivepack', 'true');
  const backend = path.join(execFileSync('git', ['--exec-path'], { encoding: 'utf8' }).trim(), 'git-http-backend');
  const server = createServer((request, response) => {
    if (request.headers.authorization !== `Basic ${Buffer.from('person:the-password').toString('base64')}`) {
      response.writeHead(401, { 'WWW-Authenticate': 'Basic realm="forge"' }).end();
      return;
    }
    const { pathname, search } = new URL(request.url ?? '', 'http://forge');
    const child = execFile(backend, {
      encoding: 'buffer', maxBuffer: 1e8,
      env: {
        PATH: process.env.PATH, GIT_PROJECT_ROOT: base, GIT_HTTP_EXPORT_ALL: '1', PATH_INFO: pathname, QUERY_STRING: search.slice(1), REMOTE_USER: 'person',
        REQUEST_METHOD: request.method, CONTENT_TYPE: request.headers['content-type'], GIT_PROTOCOL: String(request.headers['git-protocol'] ?? ''),
        ...(request.headers['content-encoding'] === undefined ? {} : { HTTP_CONTENT_ENCODING: String(request.headers['content-encoding']) }),
      },
    }, (_error, output) => {
      const end = output.indexOf('\r\n\r\n');
      const headers = Object.fromEntries(output.toString('latin1', 0, end).split('\r\n').map((line) => line.split(': ', 2) as [string, string]));
      response.writeHead(Number.parseInt(headers.Status ?? '200', 10), headers).end(output.subarray(end + 4));
    });
    if (child.stdin !== null) request.pipe(child.stdin);
  });
  servers.push(server);
  await new Promise<void>((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  const host = `127.0.0.1:${(server.address() as AddressInfo).port}`;
  write(path.join(home, '.git-credentials'), `http://person:the-password@${host}\n`);
  git(base, 'config', '--file', path.join(home, '.gitconfig'), 'credential.helper', `store --file ${path.join(home, '.git-credentials')}`);
  return `http://${host}/remote.git`;
}

export type Shell = {
  door: Door;
  // Runs a script as the agent would, in a sandbox of the same request.
  run(script: string): Promise<{ output: string; code: number | null }>;
  told: string[];
  stops(): number;
};

export async function agentShell(world: ForgeWorld, helperFile: string, role: 'worker' | 'main', { switches, ask, more, afterAgentMs }: {
  switches?: Partial<SandboxSwitches>; ask?: AgentPorts['ask']; more?: Partial<Omit<SandboxRequest, 'role'>>; afterAgentMs?: number;
} = {}): Promise<Shell> {
  // Short, as a socket's path has to be.
  const own = temporaryFolder('door-');
  const base = world.request(role, switches, { recordsFolder: own });
  // What the tests' own runner sets of git, a person does not have.
  const environment = Object.fromEntries(Object.entries(base.environment).filter(([name]) => !name.startsWith('GIT_')));
  const request: SandboxRequest = { ...base, ...more, environment: { ...environment, PATH: `${world.programs}:${process.env.PATH}`, ...more?.environment } };
  const door = await openDoor(request, { own, helperFile, runtimeFile: RUNTIME_FILE, afterAgentMs });
  if (door === null) throw new Error('No door was opened');
  const told: string[] = [];
  let stops = 0;
  door.attach({ ask: ask ?? (() => Promise.reject(new Error('Nobody was to be asked'))), tell: (text) => told.push(text), stopAfterTurn: () => { stops += 1; } });
  return {
    door, told, stops: () => stops,
    run: (text) => ran(world, { ...request, helpers: door.folder }, text),
  };
}
