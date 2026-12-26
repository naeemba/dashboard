import type { SandboxRole, SandboxSwitches } from './sandbox-request';

// By its last part, as `127.1` is an address too, and no site's name ends in a number.
const namesAnAddress = (site: string): boolean => {
  const host = site.replace(/:\d+$/, '');
  return host.endsWith(']') || !/(^|\.)(?!localhost$)[a-z][^.]*$/i.test(host);
};

function isLooserList(sites: SandboxSwitches['internet'], { internet, localServers }: SandboxSwitches): boolean {
  // A site is compared as it is written: `a.example.com` is not found in `*.example.com`.
  if (internet !== 'open') return sites === 'open' || sites.some((site) => !internet.includes(site));
  // A listed address is reached with the local servers closed too.
  return sites !== 'open' && !localServers && sites.some(namesAnAddress);
}

function isLooser(name: keyof SandboxSwitches, wanted: SandboxSwitches, given: SandboxSwitches): boolean {
  if (name === 'internet') return isLooserList(wanted.internet, given);
  // `true` opens every switch but these two, which it closes.
  return name === 'sandbox' || name === 'hookNotice' ? given[name] && !wanted[name] : wanted[name] && !given[name];
}

// What each of those is under `given` instead: `wanted` with these is no looser.
export const heldTo = (wanted: SandboxSwitches, given: SandboxSwitches): Partial<SandboxSwitches> =>
  Object.fromEntries(looserSwitches(wanted, given).map((name) => [name, given[name]]));

// The most that an agent can ask of another: what it has itself. A main merges without the switch, so there
// it is the other's own.
export const mostToGive = ({ role, switches }: { role: SandboxRole['role']; switches: SandboxSwitches }): SandboxSwitches =>
  (role === 'main' ? { ...switches, workerMerging: true } : switches);

// How an agent is held: whether it only reads, and its switches.
export type Held = { readOnly: boolean; switches: SandboxSwitches };
// Whether an agent may do no more than the other can ask of one, so that what is let through to the other is fit for it too.
export const doesNoMore = (one: Held, other: Held & { role: SandboxRole['role'] }): boolean =>
  (one.readOnly || !other.readOnly) && looserSwitches(one.switches, mostToGive(other)).length === 0;

// The switches that `wanted` opens further than `given` does.
export const looserSwitches = (wanted: SandboxSwitches, given: SandboxSwitches): (keyof SandboxSwitches)[] =>
  (Object.keys(given) as (keyof SandboxSwitches)[]).filter((name) => isLooser(name, wanted, given));
