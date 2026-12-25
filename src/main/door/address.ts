// The addresses git takes for a remote, as far as a sign-in is needed for one.

export type SshPlace = { host: string; port: string | null; path: string };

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
  const isPlace = place !== null && place.path !== '' && ![place.host, place.host.slice(place.host.indexOf('@') + 1), place.path].some((part) => part === '' || part.startsWith('-'));
  return isPlace ? place : null;
}

// On GitLab groups stand in each other, so `owner` can be `group/below`.
export type Repository = { host: string; owner: string; name: string };

// Where a forge answers ssh on the port of https.
const SSH_OVER_HTTPS: Partial<Record<string, string>> = { 'ssh.github.com': 'github.com', 'altssh.gitlab.com': 'gitlab.com' };

// The repository on a forge an address leads to, or null for another kind of place.
export function repositoryAt(address: string): Repository | null {
  const place = addressKind(address) === 'http'
    ? (URL.canParse(address) ? { host: new URL(address).host, path: new URL(address).pathname } : null)
    : sshPlace(address);
  const [, owner, name] = /^\/?([\w.-]+(?:\/[\w.-]+)*)\/([\w.-]+?)(?:\.git)?\/?$/.exec(place?.path ?? '') ?? [];
  if (place === null || owner === undefined) return null;
  const host = place.host.slice(place.host.indexOf('@') + 1).toLowerCase();
  return { host: SSH_OVER_HTTPS[host] ?? host, owner, name };
}
