// The addresses git takes for a remote, as far as a sign-in is needed for one.

// `host` has the user before an `@`, as ssh takes it.
export type SshPlace = { host: string; port: string | null; path: string };
// Where a git goes: an address of http as git has it, and for ssh what git tells ssh.
export type GitPlace = string | SshPlace;

// Ssh takes the last `@` for the end of the user.
export function splitHost(host: string): { user: string; name: string } {
  const end = host.lastIndexOf('@') + 1;
  return { user: host.slice(0, end), name: host.slice(end) };
}

// The git settings that name a server for the files of Git LFS, where that is not the remote itself.
export const LFS_SERVER = /^(lfs\.(push)?url|remote\..+\.lfs(push)?url)$/;

const SSH_URL = /^(ssh|git\+ssh|ssh\+git):\/\//i;

// Null for one git reaches without a sign-in of the person's (a folder, git://), or by a helper of its own.
export function addressKind(address: string): 'ssh' | 'http' | null {
  if (/^https?:\/\//i.test(address)) return 'http';
  if (SSH_URL.test(address)) return 'ssh';
  if (address.includes('://')) return null;
  if (/^([^/:@]+@)?\[/.test(address)) return 'ssh';
  // `host:path`, where a slash before the colon makes it a folder, and `name::` names a helper.
  return /^[^/:]+:(?!:)/.test(address) ? 'ssh' : null;
}

function urlPlace(address: string): SshPlace | null {
  if (!URL.canParse(address)) return null;
  const { username, hostname, port, pathname } = new URL(address);
  const place = decodeURIComponent(pathname);
  const host = hostname.replace(/^\[|\]$/g, '');
  return { host: username === '' ? host : `${decodeURIComponent(username)}@${host}`, port: port || null, path: place.startsWith('/~') ? place.slice(1) : place };
}

// `user@host:path`, `[host]:path` for an address with colons in it, and `[user@host:22]:path`.
function shortPlace(address: string): SshPlace | null {
  const parts = /^(?<user>[^@/[\]:]*@)?(?:\[(?<whole>[^\]]+)\]|(?<name>[^:/[\]]+)):(?<path>.+)$/s.exec(address)?.groups;
  if (parts === undefined) return null;
  const { user = '', whole, name } = parts;
  const withPort = /^(?<host>[^:]+):(?<port>\d+)$/.exec(whole ?? '')?.groups;
  return { host: `${user}${withPort?.host ?? whole ?? name}`, port: withPort?.port ?? null, path: parts.path };
}

// Null for what is no place ssh can go to. A name that begins with a dash is one of ssh's own options, and
// `-oProxyCommand=...` runs a command.
export function sshPlace(address: string): SshPlace | null {
  if (addressKind(address) !== 'ssh') return null;
  let place: SshPlace | null;
  try {
    place = SSH_URL.test(address) ? urlPlace(address) : shortPlace(address);
  } catch {
    // A `%` with no number after it.
    return null;
  }
  return place !== null && isSshPlace(place) ? place : null;
}

// Asked of a place an agent sent too, which can be anything.
export function isSshPlace({ host, port, path }: SshPlace): boolean {
  return [host, path].every((part) => typeof part === 'string') && (port === null || /^\d+$/.test(port))
    && ![host, splitHost(host).name, path].some((part) => part === '' || part.startsWith('-'));
}

// On GitLab groups stand in each other, so `owner` can be `group/below`.
export type Repository = { host: string; owner: string; name: string };

// Where a forge answers ssh on the port of https.
const SSH_OVER_HTTPS: Partial<Record<string, string>> = { 'ssh.github.com': 'github.com', 'altssh.gitlab.com': 'gitlab.com' };
export const forgeName = (host: string): string => SSH_OVER_HTTPS[host.toLowerCase()] ?? host.toLowerCase();

// The server an address is on, as a text to compare, and its name. Another port or user is another server.
export function serverOf(at: GitPlace): { server: string; name: string } | null {
  if (typeof at === 'string' && addressKind(at) === 'http') {
    if (!URL.canParse(at)) return null;
    const { origin, hostname } = new URL(at);
    return { server: origin, name: hostname };
  }
  const place = typeof at === 'string' ? sshPlace(at) : at;
  if (place === null) return null;
  const { user, name } = splitHost(place.host);
  const forge = forgeName(name);
  const isUsualPort = place.port === null || place.port === '22' || forge !== name.toLowerCase();
  return { server: `ssh://${user}${forge}${isUsualPort ? '' : `:${place.port}`}`, name: forge };
}

// The repository on a forge an address leads to, or null for another kind of place.
export function repositoryAt(address: string): Repository | null {
  const place = addressKind(address) === 'http'
    ? (URL.canParse(address) ? { host: new URL(address).host, path: new URL(address).pathname } : null)
    : sshPlace(address);
  const [, owner, name] = /^\/?([\w.-]+(?:\/[\w.-]+)*)\/([\w.-]+?)(?:\.git)?\/?$/.exec(place?.path ?? '') ?? [];
  if (place === null || owner === undefined) return null;
  return { host: forgeName(splitHost(place.host).name), owner, name };
}
