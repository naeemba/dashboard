import { createHash } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { open } from 'node:fs/promises';
import path from 'node:path';
import { addressKind, repositoryAt, splitHost, sshPlace, type GitPlace, type Repository } from './address';
import type { DoorReply, DoorRequest } from './door-protocol';
import { isSame } from './forge-command';
import { sshNameOf } from './forge-outside';
import { PUSH } from './git-words';
import type { OutsideRepository } from './outside-repository';
import { noPushRefusal, type PushesTo } from './pushed-refs';
import { isAt, reachRefusal, serversReached, written } from './reach';
import { followed, listen, startOutside, type Caller } from './run-outside';

// The files Git LFS keeps beside a repository. It speaks http of its own, with the person's sign-in, so for the
// project's servers the agent's git-lfs hands each file to a helper (helper-lfs.ts) and the app's own git-lfs
// carries it, named by its hash.

type Lfs = Extract<DoorRequest, { type: 'lfs' }>;

const HANDED_TO = 'dashboard';

// Where an address is for git-lfs, as the texts it looks its settings up by. It asks over https beside ssh too, under
// the name as it is written, and tries a protocol of its own over ssh first.
function placesOf(address: string, isWholeServer: boolean): string[] {
  const place = sshPlace(address);
  if (place === null) return addressKind(address) === 'http' && URL.canParse(address) ? [isWholeServer ? new URL(address).origin : address] : [];
  const { name } = splitHost(place.host);
  const below = isWholeServer ? '' : `/${place.path.replace(/^\/+/, '')}`;
  return [`https://${name}${below}`, `ssh://${name}${place.port === null ? '' : `:${place.port}`}${below}`];
}

// The person has git-lfs hand its files to a program of their own.
const OWN_AGENT = /^lfs\.(.+\.)?standalonetransferagent$/;

// The git settings that make the agent's git-lfs hand its files to `helper`, for the repositories the app reaches. It
// goes to any other server by itself, and to all when the person has it use a program of their own.
export async function lfsSettings(repository: OutsideRepository, helper: string): Promise<[string, string][]> {
  if (repository.allNames.some((name) => OWN_AGENT.test(name))) return [];
  const addresses = await repository.addresses();
  const [servers, lfsServers] = await Promise.all([serversReached(addresses, repository), Promise.all([true, false].map((isPush) => repository.lfsServers(isPush)))]);
  const places = new Set([...addresses.flatMap(({ remote, address }) => placesOf(address, remote !== null)), ...servers, ...lfsServers.flat().flatMap((server) => placesOf(server, false))]);
  return [
    [`lfs.customtransfer.${HANDED_TO}.path`, helper],
    ...[...places].map((place): [string, string] => (place.startsWith('ssh:') ? [`lfs.${place}.sshtransfer`, 'never'] : [`lfs.${place}.standalonetransferagent`, HANDED_TO])),
  ];
}

// A repository's own place for them, as an address of the repository.
const REPOSITORYS_OWN = /(\.git)\/info\/lfs\/?$/;
const notNamed = (server: string): string =>
  `the Git LFS server ${server} is not in the project's git settings, and .lfsconfig is a file an agent can write. The person names it there with git config lfs.url`;

// Written back to one text, only in a form that git-lfs reads as the same place.
const PLAIN_SSH = /^(ssh:\/\/([\w.+-]+@)?[\w.-]+(:\d+)?\/|([\w.+-]+@)?[\w.-]+:)[\w.~+/-]+$/;
export function textOf(at: GitPlace): string | null {
  if (typeof at === 'string') return at;
  // `host:/path` would be `https://host//path` to git-lfs.
  const isShort = at.port === null && !at.path.startsWith('/');
  const text = isShort ? `${at.host}:${at.path}` : `ssh://${at.host}${at.port === null ? '' : `:${at.port}`}/${at.path.replace(/^\/+/, '')}`;
  return PLAIN_SSH.test(text) ? text : null;
}

// The repository an address leads to, under each name its server has: an ssh alias can have a dot in it, and a real
// name can lead to a bare number.
async function repositoriesAt(address: string, repository: OutsideRepository): Promise<Repository[]> {
  const found = repositoryAt(address);
  if (found === null) return [];
  return sshPlace(address) === null ? [found] : [found, { ...found, host: await sshNameOf(found.host, repository) }];
}

// The project's address for the repository at `named`: .lfsconfig is shared, so it can say https where the person
// cloned over ssh. A place that is none of the project's stays as it is.
async function projectsPlace(named: string, isPush: boolean, repository: OutsideRepository): Promise<GitPlace> {
  const place = sshPlace(named) ?? named;
  const addresses = (await repository.addresses()).filter((one) => one.isPush === isPush).map(({ address }) => address);
  if (addresses.some((address) => isAt(place, address))) return place;
  const wanted = await repositoriesAt(named, repository);
  const found = await Promise.all(addresses.map((address) => repositoriesAt(address, repository)));
  const same = addresses.find((_, at) => found[at].some((one) => wanted.some((other) => isSame(one, other))));
  return same === undefined ? place : sshPlace(same) ?? same;
}

async function goalOf({ at, isServer, operation }: Lfs, repository: OutsideRepository): Promise<{ address: string; isServer: boolean } | { refused: string }> {
  const isPush = operation === 'upload';
  let place = at;
  if (isServer) {
    // Never a folder (`file://`): git-lfs would read and write it here, outside the sandbox.
    const named = (await repository.lfsServers(isPush)).find((server) => addressKind(server) !== null && isAt(at, server));
    if (named !== undefined) return { address: named, isServer };
    const text = textOf(at) ?? written(at);
    if (!REPOSITORYS_OWN.test(text)) return { refused: notNamed(text) };
    place = await projectsPlace(text.replace(REPOSITORYS_OWN, '$1'), isPush, repository);
  }
  const refusal = await reachRefusal(place, isPush, repository);
  if (refusal !== null) return { refused: refusal };
  const address = textOf(place);
  return address === null ? { refused: 'the app takes no files of Git LFS to an address written like that' } : { address, isServer: false };
}

// Writes what the helper sends. False when that is no file of this hash and size: the server is told both, and an
// agent can say anything.
async function keep(file: string, { oid, size }: Lfs, incoming: Caller['incoming']): Promise<boolean> {
  mkdirSync(path.dirname(file), { recursive: true });
  const kept = await open(file, 'wx');
  const hash = createHash('sha256');
  let length = 0;
  try {
    for (;;) {
      // Not with `for await`: leaving one closes the connection.
      const { value } = await incoming.next();
      if (value === undefined) return false;
      if (value.kind === 'end') return length === size && hash.digest('hex') === oid;
      length += value.data.length;
      if (length > size) return false;
      hash.update(value.data);
      await kept.writeFile(value.data);
    }
  } finally {
    await kept.close();
  }
}

const REMOTE = 'dashboard-lfs';

export async function carryLfs(request: Lfs, repository: OutsideRepository, { pushesTo }: { pushesTo: PushesTo }, caller: Caller): Promise<DoorReply> {
  const { operation, oid, size } = request;
  const isPush = operation === 'upload';
  if ((!isPush && operation !== 'download') || !/^[0-9a-f]{64}$/.test(oid) || !Number.isSafeInteger(size) || size < 0) return { refused: 'this is no file as Git LFS names one' };
  // It goes to no branch, and shows nowhere before a push names it. One who pushes nothing uploads nothing either.
  const refusal = isPush ? noPushRefusal(pushesTo) : null;
  if (refusal !== null) return { refused: refusal };
  const goal = await goalOf(request, repository);
  if ('refused' in goal) return goal;

  const storage = path.join(repository.folder, 'lfs');
  if (isPush && !(await keep(path.join(storage, 'objects', oid.slice(0, 2), oid.slice(2, 4), oid), request, caller.incoming))) return { refused: `what came is not the file ${oid}` };
  listen(caller);
  const settings = {
    [`remote.${REMOTE}.url`]: goal.address, 'remote.lfsdefault': REMOTE, 'lfs.storage': storage,
    // The agent's git-lfs has chosen already.
    'lfs.fetchinclude': '', 'lfs.fetchexclude': '',
    ...(goal.isServer && { 'lfs.url': goal.address }),
  };
  const child = startOutside({
    program: 'git', cwd: repository.folder, environment: repository.environment,
    words: [...Object.entries(settings).flatMap(([key, value]) => ['-c', `${key}=${value}`]), 'lfs', ...(isPush ? [PUSH, '--object-id', REMOTE, oid] : ['smudge'])],
  });
  // `git lfs fetch` takes only commits. This asks for one file by its hash, and prints it.
  child.stdin.end(isPush ? '' : `version https://git-lfs.github.com/spec/v1\noid sha256:${oid}\nsize ${size}\n`);
  return { code: await followed(child, caller) };
}
