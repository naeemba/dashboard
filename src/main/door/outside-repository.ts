import { copyFileSync, lstatSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { realPlace } from '../app/real-path';
import { SAFE_GIT } from '../app/git';
import { answerOf } from './run-outside';

// The repository git and `gh` run in outside the sandbox: an empty one made for one command, with the
// project's sign-in settings and its objects to read.
//
// Never the project's own. An agent writes in most of that: a log git adds a line to can be a link to the
// person's `.bashrc`, and a file the project's config includes can name a program to run. Here nothing an
// agent wrote is read as a setting, and nothing is written where it could have put something.

export type OutsidePlace = {
  // The agent's folder, and the project's git folder by where it really is.
  folder: string;
  gitFolder: string;
  // The git settings are open to the agent, so only the remotes' addresses are taken from them.
  isGitOpen: boolean;
  environment: Record<string, string>;
  // Where the repository is made: a folder no agent sees.
  own: string;
};

type Entry = { key: string; value: string | null };
export type OutsideRepository = {
  folder: string;
  environment: Record<string, string>;
  settings: Entry[];
  // The last value of a setting, as git takes it.
  setting(key: string): string | undefined;
  // Where git goes for a remote, after the person's `insteadOf`. None for a remote there is not.
  addresses(remote: string, way: { isPush: boolean }): Promise<string[]>;
  remotes: string[];
  remove(): void;
};

const ADDRESS = /^remote\..+\.(url|pushurl)$/;
// How to sign in and reach the forge. `remote.<name>.vcs` and `receivepack` name programs of no use here.
const SIGN_IN = /^(core\.(sshcommand|askpass|gitproxy)$|ssh\.|credential\.|http\.|url\.|protocol\.|remote\.pushdefault$|remote\..+\.(url|pushurl|proxy|proxyauthmethod|promisor|partialclonefilter)$)/;
// Already followed where git lists them.
const INCLUDES = /^include(if)?\./;

// What git would use there, but for what an agent could have written. The person's own settings count whole,
// read in the agent's folder for the ones that hold only there (`includeIf "gitdir:~/work/"`). Of the
// project's, only its config file itself: a file that includes can be one the project tracks.
async function trustedSettings({ folder, gitFolder, isGitOpen, environment }: OutsidePlace): Promise<{ settings: Entry[]; objectFormat: string | null }> {
  const listed = (await answerOf('git', [...SAFE_GIT, 'config', '--list', '--show-scope', '--show-origin', '-z'], { cwd: folder, environment })).split('\0');
  const settings: Entry[] = [];
  let objectFormat: string | null = null;
  for (let at = 0; at + 2 < listed.length; at += 3) {
    const [scope, origin, entry] = listed.slice(at, at + 3);
    const end = entry.indexOf('\n');
    const one: Entry = end === -1 ? { key: entry, value: null } : { key: entry.slice(0, end), value: entry.slice(end + 1) };
    if (scope === 'system' || scope === 'global') {
      if (!INCLUDES.test(one.key)) settings.push(one);
    } else if (scope === 'local' && realPlace(path.resolve(folder, origin.replace(/^file:/, ''))) === path.join(gitFolder, 'config')) {
      if ((isGitOpen ? ADDRESS : SIGN_IN).test(one.key)) settings.push(one);
      if (one.key === 'extensions.objectformat') objectFormat = one.value;
    }
  }
  return { settings, objectFormat };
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

// A shallow clone's list of commits with no parent here, which a push needs. A link is not followed.
function copyShallow(gitFolder: string, folder: string): void {
  const file = path.join(gitFolder, 'shallow');
  if (lstatSync(file, { throwIfNoEntry: false })?.isFile()) copyFileSync(file, path.join(folder, 'shallow'));
}

export async function outsideRepository(place: OutsidePlace): Promise<OutsideRepository> {
  const { settings, objectFormat } = await trustedSettings(place);
  const folder = mkdtempSync(path.join(place.own, `outside-${process.pid}-`));
  const environment = { ...place.environment, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null', GIT_DIR: folder };
  const remove = (): void => rmSync(folder, { recursive: true, force: true });
  try {
    for (const name of ['objects/info', 'refs']) mkdirSync(path.join(folder, name), { recursive: true });
    writeFileSync(path.join(folder, 'HEAD'), 'ref: refs/heads/none\n');
    writeFileSync(path.join(folder, 'objects/info/alternates'), `${path.join(place.gitFolder, 'objects')}\n`);
    copyShallow(place.gitFolder, folder);
    // The last wins: no hook of the person's own settings runs either.
    writeFileSync(path.join(folder, 'config'), configText([
      { key: 'core.repositoryformatversion', value: objectFormat === null ? '0' : '1' }, { key: 'core.bare', value: 'true' },
      ...(objectFormat === null ? [] : [{ key: 'extensions.objectformat', value: objectFormat }]),
      ...settings.map(onlyAsked), { key: 'core.hookspath', value: '/dev/null' }, { key: 'core.fsmonitor', value: 'false' },
    ]));
  } catch (error: unknown) {
    remove();
    throw error;
  }
  return {
    folder, environment, settings, remove,
    remotes: [...new Set(settings.flatMap(({ key }) => /^remote\.(.+)\.(?:url|pushurl)$/.exec(key)?.[1] ?? []))],
    setting: (key) => settings.findLast((one) => one.key === key)?.value ?? undefined,
    addresses: (remote, { isPush }) => answerOf('git', ['remote', 'get-url', '--all', ...(isPush ? ['--push'] : []), '--', remote], { cwd: folder, environment })
      .then((answer) => answer.split('\n').filter(Boolean), () => []),
  };
}
