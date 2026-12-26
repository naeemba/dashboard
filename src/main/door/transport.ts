import { once } from 'node:events';
import { posixQuoted } from '../../shared/panes/shell';
import type { GitPlace } from './address';
import { PUSHING_OFF, type DoorReply, type DoorRequest, type GitService } from './door-protocol';
import { frame, writeTo, type Frame } from './frames';
import type { OutsideRepository } from './outside-repository';
import { onlyTo, pushRefusal, type PushesTo } from './pushed-refs';
import { reachOf } from './reach';
import { endOutside, feed, followed, startOutside, type Caller } from './run-outside';
import { sshProgram } from './ssh-program';

// Git's own connection to a remote, made outside the sandbox. The agent's git does all the rest inside: it
// runs the hooks, picks the options and prints what git prints. Only what needs the sign-in is here, for a
// repository the agent may read or push to (reach.ts).

type Ssh = Extract<DoorRequest, { type: 'ssh' }>;
type Http = Extract<DoorRequest, { type: 'http' }>;
type Allowed = { pushesTo: PushesTo };

const written = (at: GitPlace): string => (typeof at === 'string' ? at : `${at.host}:${at.path}`);
const notRead = (at: GitPlace): string => `${written(at)} is not on a server the project has a remote on`;
const notPushedTo = (at: GitPlace): string => `${written(at)} is no remote or submodule in the project's git settings, so an agent does not push there`;
const OTHER_OBJECTS = 'the app pushes over http only from the project\'s folder and its git folder, submodules with them';

export async function overSsh({ at, service, version }: Ssh, repository: OutsideRepository, { pushesTo }: Allowed, caller: Caller): Promise<DoorReply> {
  // The word is the agent's, and it becomes part of a command on the forge.
  const services: GitService[] = ['git-upload-pack', 'git-receive-pack'];
  if (!services.includes(service)) return { refused: `${String(service)} is not something git asks a remote for` };
  const isPush = service === 'git-receive-pack';
  if (isPush && pushesTo === 'none') return { refused: PUSHING_OFF };
  const { mayRead, mayPush } = await reachOf(at, repository);
  if (!(isPush ? mayPush : mayRead)) return { refused: isPush ? notPushedTo(at) : notRead(at) };
  const protocol: Record<string, string> = !isPush && version !== null && /^version=[12]$/.test(version) ? { GIT_PROTOCOL: version } : {};
  const { program, before, isOpenSsh } = sshProgram(repository.environment.GIT_SSH_COMMAND ?? repository.setting('core.sshcommand'), repository.environment.GIT_SSH);
  const child = startOutside({
    program, cwd: repository.folder,
    words: [
      ...before, ...(isOpenSsh && 'GIT_PROTOCOL' in protocol ? ['-o', 'SendEnv=GIT_PROTOCOL'] : []), ...(at.port === null ? [] : ['-p', at.port]),
      at.host, `${service} ${posixQuoted(at.path)}`,
    ],
    environment: { ...repository.environment, ...protocol },
  });
  let refused: string | undefined;
  const refuse = (why: string): void => {
    refused = why;
    endOutside(child);
  };
  feed(child, isPush && pushesTo !== 'any' ? onlyTo(pushesTo, caller.incoming, refuse) : caller.incoming).catch(() => endOutside(child));
  const code = await followed(child, caller);
  return refused === undefined ? { code } : { refused };
}

// What git may say to its helper for http, line by line. The helper would also write a file anywhere (`get`),
// and sign with the person's key (`pushcert`).
const OPTION = /^option (verbosity|progress|depth|deepen-since|deepen-not|deepen-relative|followtags|dry-run|check-connectivity|force-if-includes|update-shallow|push-option|family|filter|object-format|refetch|atomic|from-promisor|no-dependents|cloning) /;
// What `--force-with-lease` expects there. By its whole hash: git takes the start of one too, and says whether it
// found an object, which would spell out the hash of one the agent cannot see. A name has no colon: git splits at another one.
// In quotes where the name has a letter outside ASCII, then written `\303\251`. One below `\200` could be that colon.
const LEASE = /^option cas ("?)refs\/([^\s:"\\]|\\[23][0-7]{2}|\\")+:([0-9a-f]{40}|[0-9a-f]{64})\1$/;
const PUSH = /^push \+?([0-9a-f]{40}|[0-9a-f]{64})?:(refs\/[^\s:]+)$/;
const OLD_SERVER = 'This server speaks only an old version of git\'s protocol, which does not work from the sandbox';
const FETCH_ALL = 'stateless-connect git-upload-pack';

type Said = 'pass' | 'reads' | 'writes' | 'unsupported' | { refused: string };
export function httpLine(line: string): Said {
  if (line === '' || line === 'capabilities' || OPTION.test(line) || LEASE.test(line)) return 'pass';
  if (line.startsWith('option cas ')) return { refused: 'a lease is taken only on a whole hash' };
  if (line.startsWith('option ')) return 'unsupported';
  if (line === 'list') return 'reads';
  if (line === 'list for-push' || PUSH.test(line)) return 'writes';
  if (line === FETCH_ALL) return 'reads';
  // How git goes on when the server speaks no version 2: the objects would land outside.
  if (/^(fetch|connect|stateless-connect) /.test(line)) return { refused: OLD_SERVER };
  return { refused: `git's helper is not asked for "${line.split(' ')[0]}" here` };
}

// `git remote-https`, which knows the person's way to sign in, with the agent's git at the other end.
// `hasObjects`: `repository` reads those of the one the agent pushes from.
export async function overHttp({ address }: Http, repository: OutsideRepository, { pushesTo, hasObjects }: Allowed & { hasObjects: boolean }, caller: Caller): Promise<DoorReply> {
  const { mayRead, mayPush, remote } = await reachOf(address, repository);
  if (!mayRead && !mayPush) return { refused: notRead(address) };
  const child = startOutside({ program: 'git', words: [/^https/i.test(address) ? 'remote-https' : 'remote-http', remote ?? address, address], cwd: repository.folder, environment: repository.environment });
  let refused: string | undefined;
  // What it said since the last line it was given: how much, how it began and how it ends.
  let heard = { length: 0, start: '', end: '' };
  let more = Promise.withResolvers<void>();
  const ended = Promise.race([once(child, 'close'), caller.gone]).then(() => false);
  async function pass(): Promise<void> {
    for await (const piece of child.stdout as AsyncIterable<Buffer>) {
      const text = piece.toString('latin1');
      heard = { length: heard.length + piece.length, start: heard.start || text[0], end: (heard.end + text.slice(-2)).slice(-2) };
      more.resolve();
      if (refused === undefined) await writeTo(caller.outgoing, frame('output', piece));
    }
  }

  // Gives it a line and waits for the whole answer: what is left of one could be taken for the next one's.
  // False when it ended instead.
  async function give(line: string, isWhole: () => boolean): Promise<boolean> {
    heard = { length: 0, start: '', end: '' };
    await writeTo(child.stdin, Buffer.from(`${line}\n`));
    while (!isWhole()) {
      more = Promise.withResolvers<void>();
      if (!(await Promise.race([more.promise.then(() => true), ended]))) return false;
    }
    return true;
  }
  const isLine = (): boolean => heard.end.endsWith('\n');
  // Up to an empty line, which can be all of it.
  const isBlock = (): boolean => heard.end === '\n\n' || (heard.length === 1 && heard.end === '\n');

  // Pushes come several together, and are answered after the empty line that ends them.
  let isPushing = false;
  async function say(line: string): Promise<'lines' | 'everything' | 'over'> {
    const said = httpLine(line);
    if (said === 'unsupported') {
      await writeTo(caller.outgoing, frame('output', 'unsupported\n'));
      return 'lines';
    }
    const reference = PUSH.exec(line)?.[2];
    const isPush = reference !== undefined;
    if (typeof said === 'object') refused = said.refused;
    else if (said === 'writes' && pushesTo === 'none') refused = PUSHING_OFF;
    else if (said === 'writes' && !mayPush) refused = notPushedTo(address);
    else if (said === 'writes' && !hasObjects) refused = OTHER_OBJECTS;
    else if (said === 'reads' && !mayRead) refused = notRead(address);
    else if (reference !== undefined) refused = pushRefusal(pushesTo, reference) ?? undefined;
    if (refused !== undefined) return 'over';
    const isAnswered = !isPush && (line !== '' || isPushing);
    isPushing = isPush;
    const goesOn = await give(line, !isAnswered ? () => true : line === FETCH_ALL ? () => heard.length > 0 : line.startsWith('option ') ? isLine : isBlock);
    if (line !== FETCH_ALL) return goesOn ? 'lines' : 'over';
    // An empty line: from here on it is the server's own words, both ways. Anything else, and it would go on
    // taking lines that nobody looks at.
    if (goesOn && heard.start === '\n') return 'everything';
    refused = OLD_SERVER;
    return 'over';
  }

  async function read(incoming: AsyncIterable<Frame>): Promise<void> {
    let left = Buffer.alloc(0);
    let state: Awaited<ReturnType<typeof say>> = 'lines';
    for await (const { kind, data } of incoming) {
      if (kind === 'end') child.stdin.end();
      // Read on to the end: leaving would close the connection before the reply is sent.
      if (kind !== 'input' || state === 'over') continue;
      left = Buffer.concat([left, data]);
      for (let end = left.indexOf('\n'); state === 'lines' && end !== -1; end = left.indexOf('\n')) {
        const line = left.toString('utf8', 0, end);
        left = left.subarray(end + 1);
        state = await say(line);
      }
      if (state === 'over') endOutside(child);
      if (state === 'everything' && left.length > 0) {
        await writeTo(child.stdin, left);
        left = Buffer.alloc(0);
      }
    }
  }
  read(caller.incoming).catch(() => endOutside(child));
  const passed = pass().catch(() => undefined);
  const code = await followed(child, caller, { output: null });
  await Promise.race([passed, caller.gone]);
  return refused === undefined ? { code } : { refused };
}
