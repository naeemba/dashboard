import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { realPlace } from '../app/real-path';
import { SAFE_GIT } from '../app/git';
import { PUSH } from './git-words';
import { lendObjects } from './lent-objects';
import { answerOf } from './run-outside';

// The repository git, `gh` and `glab` run in outside the sandbox: an empty one made for one command, with the
// project's sign-in settings, and for a push over http the objects it sends.
//
// Never the project's own. An agent writes in most of that: a log git adds a line to can be a link to the
// person's `.bashrc`, and a file the project's config includes can name a program to run. Here nothing an
// agent wrote is read as a setting, and nothing is written where it could have put something.

export type OutsidePlace = {
  // The agent's folder, and the project's git folder by where it really is.
  folder: string;
  gitFolder: string;
  // The git folder whose objects are read here: the project's, or a submodule's own. None without it.
  objectsOf?: string;
  // What the agent cannot see, so no objects are read there.
  hidden: string[];
  // The git settings are open to the agent, so only the remotes' addresses are taken from them.
  isGitOpen: boolean;
  environment: Record<string, string>;
  // Where the repository is made: a folder no agent sees.
  own: string;
};

type Entry = { key: string; value: string | null };
// `remote` is null for a submodule. Its address is the one in the project's config, where `git submodule init`
// writes it and an agent cannot.
export type ProjectAddress = { remote: string | null; address: string; isPush: boolean };
export type OutsideRepository = {
  folder: string;
  environment: Record<string, string>;
  // The last value of a setting, as git takes it.
  setting(key: string): string | undefined;
  // Where git goes for the project, after the person's `insteadOf`.
  addresses(): Promise<ProjectAddress[]>;
  // Servers for the files of Git LFS alone, from the same settings: the ones they go to, or come from.
  lfsServers(isPush: boolean): Promise<string[]>;
  remotes: string[];
  // Every setting git sees in the agent's folder, by name alone: one an agent wrote is among them.
  allNames: string[];
  remove(): void;
};

// Where Git LFS keeps its files when that is not the remote itself.
const LFS_SERVER = /^(lfs\.(push)?url|remote\..+\.lfs(push)?url)$/;
const SUBMODULE = /^submodule\..+\.url$/;
const ADDRESS = /^(remote\..+\.(url|pushurl)|submodule\..+\.url)$/;
const isAddress = (key: string): boolean => ADDRESS.test(key) || LFS_SERVER.test(key);
// How to sign in and reach the forge. `remote.<name>.vcs` and `receivepack` name programs of no use here.
const SIGN_IN = /^(core\.(sshcommand|askpass|gitproxy)$|ssh\.|credential\.|http\.|url\.|protocol\.|remote\.pushdefault$|remote\..+\.(proxy|proxyauthmethod|promisor|partialclonefilter)$)/;
// Already followed where git lists them.
const INCLUDES = /^include(if)?\./;

// Git reads files here that an agent can write: a file the config includes, and the list of folders the project
// borrows objects from. It takes either in whole, and files that include each other grow many times at each level.
// This is outside the sandbox, so without limits an agent could use up the person's memory.
const LIMITS = { timeout: 10_000, mostOutput: 16 * 1024 * 1024, mostMemoryKb: 256 * 1024 };
const NOT_READ = 'git could not read the project\'s settings within the app\'s limits of 10 seconds, 16 MB of settings and 256 MB of memory. A file the git config includes can be damaged, too large or included over and over, or .git/objects/info/alternates too large';
async function listedSettings(folder: string, environment: Record<string, string>): Promise<string[]> {
  try {
    return (await answerOf('git', [...SAFE_GIT, 'config', '--list', '--show-scope', '--show-origin', '-z'], { cwd: folder, environment, ...LIMITS })).split('\0');
  } catch (error: unknown) {
    throw new Error(NOT_READ, { cause: error });
  }
}

// What git would use there, but for what an agent could have written. The person's own settings count whole,
// read in the agent's folder for the ones that hold only there (`includeIf "gitdir:~/work/"`). Of the
// project's, only its config file itself: a file that includes can be one the project tracks.
async function trustedSettings({ folder, gitFolder, isGitOpen, environment }: OutsidePlace): Promise<{ settings: Entry[]; objectFormat: string | null; allNames: string[] }> {
  const listed = await listedSettings(folder, environment);
  const settings: Entry[] = [];
  let objectFormat: string | null = null;
  const allNames: string[] = [];
  for (let at = 0; at + 2 < listed.length; at += 3) {
    const [scope, origin, entry] = listed.slice(at, at + 3);
    const end = entry.indexOf('\n');
    const one: Entry = end === -1 ? { key: entry, value: null } : { key: entry.slice(0, end), value: entry.slice(end + 1) };
    allNames.push(one.key);
    if (scope === 'system' || scope === 'global') {
      if (!INCLUDES.test(one.key)) settings.push(one);
    } else if (scope === 'local' && realPlace(path.resolve(folder, origin.replace(/^file:/, ''))) === path.join(gitFolder, 'config')) {
      if (isAddress(one.key) || (!isGitOpen && SIGN_IN.test(one.key))) settings.push(one);
      if (one.key === 'extensions.objectformat') objectFormat = one.value;
    }
  }
  return { settings, objectFormat, allNames };
}

// git's own `store` helper writes its file anew after every sign-in that worked, and a file hidden by its name
// is in sight of an agent that already runs once another stands there. So here it is only asked.
const STORE = /^(store|git credential-store|!\s*git credential-store|\/\S*\/git-credential-store)(?=\s|$)/;
export function onlyAsked({ key, value }: Entry): Entry {
  if (value === null || !/^credential\.(.+\.)?helper$/.test(key) || !STORE.test(value)) return { key, value };
  return { key, value: `!f() { test "$1" != get || ${value.replace(STORE, 'git credential-store')} get; }; f` };
}

const quoted = (text: string): string => `"${text.replace(/[\\"]/g, '\\$&').replaceAll('\n', '\\n').replaceAll('\t', '\\t')}"`;

export function configText(entries: Entry[]): string {
  return entries.map(({ key, value }) => {
    const [first, last] = [key.indexOf('.'), key.lastIndexOf('.')];
    const section = first === last ? key.slice(0, first) : `${key.slice(0, first)} "${key.slice(first + 1, last).replace(/[\\"]/g, '\\$&')}"`;
    return `[${section}]\n\t${key.slice(last + 1)}${value === null ? '' : ` = ${quoted(value)}`}\n`;
  }).join('');
}

// A submodule is asked for as one more remote, under a name git gives none, and only here: `gh` runs in the
// repository too, and would take it for one of the project's.
const AS_REMOTE = 'submodule:';
async function addressesIn(submodules: string[], place: { cwd: string; environment: Record<string, string> }): Promise<ProjectAddress[]> {
  const added = submodules.flatMap((address, at): [string, string][] => [[`GIT_CONFIG_KEY_${at}`, `remote.${AS_REMOTE}${at}.url`], [`GIT_CONFIG_VALUE_${at}`, address]]);
  const environment = { ...place.environment, ...Object.fromEntries(added), GIT_CONFIG_COUNT: String(submodules.length) };
  return (await answerOf('git', ['remote', '-v'], { ...place, environment })).split('\n').flatMap((line) => {
    const [, name, address, way] = /^(.+?)\t(.*) \((fetch|push)\)/.exec(line) ?? [];
    return name === undefined ? [] : [{ remote: name.startsWith(AS_REMOTE) ? null : name, address, isPush: way === PUSH }];
  });
}

export async function outsideRepository(place: OutsidePlace): Promise<OutsideRepository> {
  const { settings, objectFormat, allNames } = await trustedSettings(place);
  const folder = mkdtempSync(path.join(place.own, `outside-${process.pid}-`));
  const environment = { ...place.environment, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null', GIT_DIR: folder };
  const remove = (): void => rmSync(folder, { recursive: true, force: true });
  try {
    for (const name of ['objects/info', 'refs']) mkdirSync(path.join(folder, name), { recursive: true });
    writeFileSync(path.join(folder, 'HEAD'), 'ref: refs/heads/none\n');
    if (place.objectsOf !== undefined) lendObjects(place.objectsOf, folder, { hidden: place.hidden, opened: [place.folder, place.gitFolder] });
    // The last wins: no hook of the person's own settings runs either.
    writeFileSync(path.join(folder, 'config'), configText([
      { key: 'core.repositoryformatversion', value: objectFormat === null ? '0' : '1' }, { key: 'core.bare', value: 'true' },
      ...(objectFormat === null ? [] : [{ key: 'extensions.objectformat', value: objectFormat }]),
      // Not the servers of Git LFS: one of the project's would count for a submodule too (lfs-outside.ts).
      ...settings.filter(({ key }) => !LFS_SERVER.test(key)).map(onlyAsked), { key: 'core.hookspath', value: '/dev/null' }, { key: 'core.fsmonitor', value: 'false' },
    ]));
  } catch (error: unknown) {
    remove();
    throw error;
  }
  return {
    folder, environment, remove, allNames,
    remotes: [...new Set(settings.flatMap(({ key }) => /^remote\.(.+)\.(?:url|pushurl)$/.exec(key)?.[1] ?? []))],
    setting: (key) => settings.findLast((one) => one.key === key)?.value ?? undefined,
    addresses: () => addressesIn(settings.flatMap(({ key, value }) => (SUBMODULE.test(key) && value !== null ? [value] : [])), { cwd: folder, environment }),
    async lfsServers(isPush) {
      const isNamed = (name: string): boolean => settings.some(({ key }) => key === name);
      // One for pushes stands before the other, and `lfs.pushurl` before all.
      const counts = (key: string): boolean => (key.endsWith('pushurl') ? isPush : !isPush || !(isNamed('lfs.pushurl') || isNamed(key.replace(/url$/, 'pushurl'))));
      const named = settings.flatMap(({ key, value }) => (LFS_SERVER.test(key) && counts(key) && value !== null ? [value] : []));
      return named.length === 0 ? [] : (await addressesIn(named, { cwd: folder, environment })).flatMap(({ remote, address, isPush: isPushRow }) => (remote === null && !isPushRow ? [address] : []));
    },
  };
}
