import path from 'node:path';
import { addressKind, type GitPlace, type SshPlace } from './address';
import { callApp, codeOf, type Call } from './call-app';
import { HASH, OTHER_SSH, type DoorFacts, type DoorRequest, type GitService } from './door-protocol';
import { runHere, type RealGit } from './real-git';
import { sshProgram } from './ssh-program';

// What every git of the agent starts for a connection, in the place of ssh and of its own program for http: a clone
// and the git that `git submodule` runs have it too, as it comes with the environment (door.ts). Where the app
// makes the connection, git's side of it is handed over. Anywhere else the program git meant runs, in the sandbox.

async function isTheApps(door: string, at: GitPlace): Promise<boolean> {
  const reply = await (await callApp(door, { type: 'place', at })).reply;
  if ('refused' in reply) throw new Error(reply.refused);
  return reply.code === 0;
}

// The reply ends this process, though git may still have its end open.
async function open(door: string, request: DoorRequest): Promise<{ app: Call; over: Promise<number> }> {
  const app = await callApp(door, request);
  const over = app.reply.then((reply) => codeOf(reply, 'git'));
  void over.then((code) => process.exit(code));
  return { app, over };
}

// `[-o SendEnv=GIT_PROTOCOL] [-4|-6] [-p <port>] <host> "git-upload-pack '<path>'"`, as git calls OpenSSH.
export function sshWords(words: string[]): { at: SshPlace; service: string } | null {
  const left = [...words];
  let port: string | null = null;
  while (left[0]?.startsWith('-')) {
    const option = left.shift();
    if (option === '-p') port = left.shift() ?? null;
    else if (option === '-o') left.shift();
  }
  const [host, command, ...more] = left;
  const [, service, quoted] = /^(\S+) '(.*)'$/s.exec(command ?? '') ?? [];
  if (service === undefined || more.length > 0) return null;
  return { at: { host, port, path: quoted.replace(/'\\(['!])'/g, '$1') }, service };
}

export async function runSsh(door: string, words: string[], git: RealGit): Promise<number> {
  const asked = sshWords(words);
  if (asked === null || !(await isTheApps(door, asked.at))) {
    const { program, before, isOpenSsh } = sshProgram(process.env[OTHER_SSH] || git.tryAnswer('config', '--get', 'core.sshCommand'), process.env.GIT_SSH);
    // Git takes this helper for OpenSSH. Any other program would take `-o` for the host.
    return runHere(program, [...before, ...(isOpenSsh || words[0] !== '-o' ? words : words.slice(2))]);
  }
  const { app, over } = await open(door, { type: 'ssh', at: asked.at, service: asked.service as GitService, version: process.env.GIT_PROTOCOL ?? null });
  for await (const piece of process.stdin as AsyncIterable<Buffer>) await app.say(piece);
  app.end();
  return over;
}

// The app's side has none of the agent's branches, only the objects, so what is pushed goes by its hash.
export function byHash(line: string, hashOf: (name: string) => string): string {
  const [, force, name, to] = /^push (\+?)([^:]*):(.*)$/s.exec(line) ?? [];
  return name === undefined || name === '' || HASH.test(name) ? line : `push ${force}${hashOf(name)}:${to}`;
}

export async function runHttp(door: string, { gitPrograms }: DoorFacts, words: string[], git: RealGit): Promise<number> {
  const address = words[1] ?? words[0] ?? '';
  if (addressKind(address) !== 'http' || !(await isTheApps(door, address))) return runHere(path.join(gitPrograms, 'git-remote-https'), words);
  const { app, over } = await open(door, { type: 'http', address, gitFolder: git.tryAnswer('rev-parse', '--path-format=absolute', '--git-common-dir') });
  let left = Buffer.alloc(0);
  // One line of git's at a time, until one opens the connection: after that nothing more is a line.
  let isOpen = false;
  for await (const piece of process.stdin as AsyncIterable<Buffer>) {
    left = Buffer.concat([left, piece]);
    for (let end = left.indexOf('\n'); !isOpen && end !== -1; end = left.indexOf('\n')) {
      const line = left.toString('utf8', 0, end);
      left = left.subarray(end + 1);
      isOpen = line.startsWith('stateless-connect ');
      await app.say(Buffer.from(`${byHash(line, (name) => git.answer('rev-parse', '--verify', name))}\n`));
    }
    if (!isOpen || left.length === 0) continue;
    await app.say(left);
    left = Buffer.alloc(0);
  }
  app.end();
  return over;
}
