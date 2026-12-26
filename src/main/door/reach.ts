import { isSshPlace, serverOf, sshPlace, type GitPlace } from './address';
import { sshNameOf } from './forge-outside';
import type { OutsideRepository, ProjectAddress } from './outside-repository';

// Which repositories the app connects an agent's git to with the person's sign-in (sandbox-decision-10). It pushes
// only where the closed git settings of the project name the very address, for a remote or a submodule. It reads
// there, and any repository on a server the project has a remote on.

type Reach = {
  mayRead: boolean;
  mayPush: boolean;
  // The project's remote that is there.
  remote: string | null;
};

// Written so that git, curl and `new URL` agree on the host. GitLab answers what is below `/-/` too, and sends a
// release's file on to any address its release names.
const PLAIN_HTTP = /^https?:\/\/([^\s@/\\?#]+@)?[a-z\d.-]+(:\d+)?(\/(?!(-|\.{1,2})(\/|$))[\w.~+-]+)+\/?$/i;

export function isAt(at: GitPlace, address: string): boolean {
  if (typeof at === 'string') return at === address;
  const place = sshPlace(address);
  return place !== null && place.host === at.host && place.port === at.port && place.path === at.path;
}

// A forge answers under one name for both ways to sign in, so a remote over ssh opens https there, and the other
// way round. Never plain http, where the password can be read on the way.
async function serversBeside(address: string, repository: OutsideRepository): Promise<string[]> {
  const found = serverOf(address);
  if (found === null) return [];
  const names = [found.name, ...(sshPlace(address) === null ? [] : [await sshNameOf(found.name, repository)])];
  return [found.server, ...names.flatMap((name) => [`https://${name}`, `ssh://git@${name}`])];
}

// Every repository on one of these is read. `all`: what `repository.addresses()` answered.
export async function serversReached(all: ProjectAddress[], repository: OutsideRepository): Promise<string[]> {
  const remotes = new Set(all.flatMap(({ remote, address }) => (remote === null ? [] : [address])));
  return (await Promise.all([...remotes].map((address) => serversBeside(address, repository)))).flat();
}

export async function reachOf(at: GitPlace, repository: OutsideRepository): Promise<Reach> {
  // It is the agent's word, and becomes words of a program.
  if (!(typeof at === 'string' ? /^https?:\/\//i.test(at) : isSshPlace(at))) return { mayRead: false, mayPush: false, remote: null };
  const all = await repository.addresses();
  const here = all.filter(({ address }) => isAt(at, address));
  const server = typeof at === 'string' && !PLAIN_HTTP.test(at) ? undefined : serverOf(at)?.server;
  const isBeside = async (): Promise<boolean> => server !== undefined && (await serversReached(all, repository)).includes(server);
  return {
    mayPush: here.some(({ isPush }) => isPush),
    mayRead: here.some(({ isPush }) => !isPush) || await isBeside(),
    remote: here.find(({ remote }) => remote !== null)?.remote ?? null,
  };
}

export const written = (at: GitPlace): string => (typeof at === 'string' ? at : `${at.host}:${at.path}`);
export const notRead = (at: GitPlace): string => `${written(at)} is not on a server the project has a remote on`;
export const notPushedTo = (at: GitPlace): string => `${written(at)} is no remote or submodule in the project's git settings, so an agent does not push there`;

export async function reachRefusal(at: GitPlace, isPush: boolean, repository: OutsideRepository): Promise<string | null> {
  const { mayRead, mayPush } = await reachOf(at, repository);
  if (isPush) return mayPush ? null : notPushedTo(at);
  return mayRead ? null : notRead(at);
}
