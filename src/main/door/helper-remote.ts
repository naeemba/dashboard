import { addressKind } from './address';
import { callApp, codeOf, write, type Call } from './call-app';
import type { DoorRequest, GitService } from './door-protocol';
import type { RealGit } from './real-git';

// What git starts for a remote of the project (`remote.<name>.vcs`): it hands git's side of the connection to
// the app, which makes the connection outside with the person's sign-in.

const HASH = /^([0-9a-f]{40}|[0-9a-f]{64})$/;

// The app's side has none of the agent's branches, only the objects, so what is pushed goes by its hash.
export function byHash(line: string, hashOf: (name: string) => string): string {
  const [, force, name, to] = /^push (\+?)([^:]*):(.*)$/s.exec(line) ?? [];
  return name === undefined || name === '' || HASH.test(name) ? line : `push ${force}${hashOf(name)}:${to}`;
}

export async function runRemote(door: string, [remote, address]: string[], git: RealGit): Promise<number> {
  const kind = addressKind(address);
  if (kind === null) return codeOf({ refused: `${address} needs no sign-in, so the app does not go there` }, 'git');
  let left = Buffer.alloc(0);
  // One line of git's at a time, until one opens the connection: after that nothing more is a line.
  let isOpen = false;
  let call: Call | undefined;
  let over: Promise<number> | undefined;
  // The reply ends this process, though git may still have its end open.
  async function open(request: DoorRequest): Promise<void> {
    call = await callApp(door, request);
    over = call.reply.then((reply) => codeOf(reply, 'git'));
    void over.then((code) => process.exit(code));
  }
  if (kind === 'http') await open({ type: 'http', remote, address });

  async function hear(line: string): Promise<void> {
    if (kind === 'http') {
      isOpen = line.startsWith('stateless-connect ');
      await call?.say(Buffer.from(`${byHash(line, (name) => git.answer('rev-parse', '--verify', name))}\n`));
    } else if (line === 'capabilities') await write(process.stdout, 'connect\n\n');
    else if (line.startsWith('connect ')) {
      isOpen = true;
      await open({ type: 'ssh', remote, address, service: line.slice('connect '.length) as GitService });
      await write(process.stdout, '\n');
    } else if (line !== '') throw new Error(`git asked its helper for "${line}"`);
  }

  for await (const piece of process.stdin as AsyncIterable<Buffer>) {
    left = Buffer.concat([left, piece]);
    for (let end = left.indexOf('\n'); !isOpen && end !== -1; end = left.indexOf('\n')) {
      const line = left.toString('utf8', 0, end);
      left = left.subarray(end + 1);
      await hear(line);
    }
    if (!isOpen || left.length === 0) continue;
    await call?.say(left);
    left = Buffer.alloc(0);
  }
  call?.end();
  return over ?? 0;
}
