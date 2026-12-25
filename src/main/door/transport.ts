import path from 'node:path';
import { posixQuoted } from '../../shared/panes/shell';
import { sshPlace } from './address';
import { PUSHING_OFF, type DoorReply, type DoorRequest, type GitService } from './door-protocol';
import { frame, type Frame } from './frames';
import type { OutsideRepository } from './outside-repository';
import { endOutside, feed, followed, startOutside, writeTo, type Caller } from './run-outside';

// Git's own connection to a remote, made outside the sandbox. The agent's git does all the rest inside: it
// runs the hooks, picks the options and prints what git prints. Only what needs the sign-in is here, for one
// remote of the project and at the address its config has.

type Ssh = Extract<DoorRequest, { type: 'ssh' }>;
type Http = Extract<DoorRequest, { type: 'http' }>;
type Allowed = { pushing: boolean };

const otherAddress = (remote: string, address: string): string => `${address} is not where the project's git settings say ${remote} is`;

// What ssh is called, and whether it is OpenSSH itself: only that is sure to know `-o`.
function sshProgram({ environment, setting }: OutsideRepository): { program: string; before: string[]; isOpenSsh: boolean } {
  const command = environment.GIT_SSH_COMMAND ?? setting('core.sshcommand');
  // A command line of the person's, which git hands to a shell too.
  if (command !== undefined) return { program: '/bin/sh', before: ['-c', `${command} "$@"`, command], isOpenSsh: path.basename(command.trim().split(/\s/)[0]) === 'ssh' };
  const program = environment.GIT_SSH ?? 'ssh';
  return { program, before: [], isOpenSsh: path.basename(program) === 'ssh' };
}

export async function overSsh({ remote, address, service }: Ssh, repository: OutsideRepository, { pushing }: Allowed, caller: Caller): Promise<DoorReply> {
  // The word is the agent's, and it becomes part of a command on the forge.
  const services: GitService[] = ['git-upload-pack', 'git-receive-pack'];
  if (!services.includes(service)) return { refused: `${String(service)} is not something git asks a remote for` };
  const isPush = service === 'git-receive-pack';
  if (isPush && !pushing) return { refused: PUSHING_OFF };
  if (!(await repository.addresses(remote, { isPush })).includes(address)) return { refused: otherAddress(remote, address) };
  const place = sshPlace(address);
  if (place === null) return { refused: `${address} is not an address ssh can go to` };
  const { program, before, isOpenSsh } = sshProgram(repository);
  const child = startOutside({
    program, cwd: repository.folder,
    words: [
      ...before, ...(isOpenSsh && !isPush ? ['-o', 'SendEnv=GIT_PROTOCOL'] : []), ...(place.port === null ? [] : ['-p', place.port]),
      place.host, `${service} ${posixQuoted(place.path)}`,
    ],
    environment: { ...repository.environment, ...(isPush ? {} : { GIT_PROTOCOL: 'version=2' }) },
  });
  feed(child, caller.incoming).catch(() => endOutside(child));
  return { code: await followed(child, caller) };
}

// What git may say to its helper for http, line by line. The helper would also write a file anywhere (`get`),
// and sign with the person's key (`pushcert`).
const OPTION = /^option (verbosity|progress|depth|deepen-since|deepen-not|deepen-relative|followtags|dry-run|check-connectivity|cas|force-if-includes|update-shallow|push-option|family|filter|object-format|refetch|atomic|from-promisor|no-dependents|cloning) /;
const PUSH = /^push \+?([0-9a-f]{40}|[0-9a-f]{64})?:refs\/\S+$/;
const FETCH_ALL = 'stateless-connect git-upload-pack';

type Said = 'pass' | 'reads' | 'writes' | 'unsupported' | { refused: string };
export function httpLine(line: string): Said {
  if (line === '' || line === 'capabilities' || OPTION.test(line)) return 'pass';
  if (line.startsWith('option ')) return 'unsupported';
  if (line === 'list') return 'reads';
  if (line === 'list for-push' || PUSH.test(line)) return 'writes';
  if (line === FETCH_ALL) return 'reads';
  // How git goes on when the server speaks no version 2: the objects would land outside.
  if (/^(fetch|connect|stateless-connect) /.test(line)) return { refused: 'This server speaks only an old version of git\'s protocol, which does not work from the sandbox' };
  return { refused: `git's helper is not asked for "${line.split(' ')[0]}" here` };
}

// `git remote-https`, which knows the person's way to sign in, with the agent's git at the other end.
export async function overHttp({ remote, address }: Http, repository: OutsideRepository, { pushing }: Allowed, caller: Caller): Promise<DoorReply> {
  const [fetched, pushed] = await Promise.all([false, true].map((isPush) => repository.addresses(remote, { isPush })));
  if (!/^https?:\/\//i.test(address) || ![...fetched, ...pushed].includes(address)) return { refused: otherAddress(remote, address) };
  const child = startOutside({ program: 'git', words: [/^https/i.test(address) ? 'remote-https' : 'remote-http', remote, address], cwd: repository.folder, environment: repository.environment });
  let refused: string | undefined;
  // Settled with the program's first words after a line, for the one whose answer decides what comes next.
  let answered: ((words: string) => void) | undefined;
  async function pass(): Promise<void> {
    for await (const piece of child.stdout as AsyncIterable<Buffer>) {
      answered?.(piece.toString('latin1'));
      answered = undefined;
      if (refused === undefined) await writeTo(caller.outgoing, frame('output', piece));
    }
  }

  async function say(line: string): Promise<'lines' | 'everything' | 'over'> {
    const said = httpLine(line);
    if (said === 'unsupported') {
      await writeTo(caller.outgoing, frame('output', 'unsupported\n'));
      return 'lines';
    }
    if (typeof said === 'object') refused = said.refused;
    else if (said === 'writes' && !pushing) refused = PUSHING_OFF;
    else if (said !== 'pass' && !(said === 'writes' ? pushed : fetched).includes(address)) refused = otherAddress(remote, address);
    if (refused !== undefined) return 'over';
    const answer = line === FETCH_ALL ? new Promise<string>((resolve) => { answered = resolve; }) : null;
    await writeTo(child.stdin, Buffer.from(`${line}\n`));
    if (answer === null) return 'lines';
    // An empty line: from here on it is the server's own words, both ways. Anything else, and it would go on
    // taking lines that nobody looks at.
    const first = await Promise.race([answer, caller.gone.then(() => 'gone')]);
    if (first.startsWith('\n')) return 'everything';
    refused = 'This server speaks only an old version of git\'s protocol, which does not work from the sandbox';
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
  const code = await followed(child, caller, { withOutput: false });
  await Promise.race([passed, caller.gone]);
  return refused === undefined ? { code } : { refused };
}
