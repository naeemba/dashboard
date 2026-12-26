import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { forgeName, repositoryAt, sshPlace, type Repository } from './address';
import type { DoorReply } from './door-protocol';
import type { ForgeRun, MayMerge } from './forge-command';
import type { OutsideRepository } from './outside-repository';
import { answerOf, followed, startOutside, type Caller } from './run-outside';
import { hidingFields } from './secret-fields';

// Runs a forge's own program for an agent outside the sandbox, with the person's sign-in. It stands in the empty
// repository made for it, never in the project: `gh` and `glab` run git where they stand.

// `known`: the variables the agent has too. `environment` has the sign-in as well.
export type ForgeOutside = { repository: OutsideRepository; environment: Record<string, string>; known: Record<string, string>; pushing: boolean; isGitOpen: boolean; mayMerge: MayMerge };

// `GITLAB_HOST` and `GH_HOST` can be written as an address.
const hostOf = (named: string): string => named.replace(/^https?:\/\//i, '').replace(/\/+$/, '').toLowerCase();

// Whether a sign-in with no host to its name may go to `host`: to the one the person names beside it, or to one the
// project has a remote on. With the git settings open to the agent it can have made the remote itself.
export function mayHaveSignIn(host: string, named: string | undefined, own: Repository[], isGitOpen: boolean): boolean {
  return (named !== undefined && host === hostOf(named)) || (!isGitOpen && own.some((one) => one.host === host));
}

// The host a token kept in one of `variables` is for: such a token has no host to its name, while a sign-in the
// program keeps itself is for one host and goes to no other.
export const hostOfToken = (environment: Record<string, string>, variables: string[], host: string | undefined): string | undefined =>
  (variables.some((name) => environment[name]) ? host : undefined);

// `git@work:owner/name`, where the person's ssh settings say what `work` is.
async function onForge(address: string, repository: Pick<OutsideRepository, 'folder' | 'environment'>): Promise<Repository | null> {
  const found = repositoryAt(address);
  return found === null || found.host.includes('.') || sshPlace(address) === null ? found : { ...found, host: await sshNameOf(found.host, repository) };
}
// The host the person's ssh settings give a name.
async function sshNameOf(host: string, { folder, environment }: Pick<OutsideRepository, 'folder' | 'environment'>): Promise<string> {
  const answer = await answerOf('ssh', ['-G', host], { cwd: folder, environment }).catch(() => '');
  return forgeName(/^hostname (.+)$/m.exec(answer)?.[1] ?? host);
}
// The names of the server an address is on: `name`, as it is written there, and over ssh the one ssh gives it too. An
// ssh alias can have a dot in it, and a real name can lead to a bare number, so neither stands for the other.
export async function serverNames(address: string, name: string, repository: Pick<OutsideRepository, 'folder' | 'environment'>): Promise<string[]> {
  return sshPlace(address) === null ? [name] : [name, await sshNameOf(name, repository)];
}

export type ForgeRemotes = {
  // The remotes its program looks at before the others when nobody is there to choose.
  first: string[];
  // Whether a repository can be on this forge, which is a guess: any host can be a GitLab.
  isHere: (one: Repository) => boolean;
  // The host the person names in a variable. Its remotes come before all others, as they do for the program.
  named: string | undefined;
  // `hostOfToken`. With a remote on it, no other host that `takesToken` counts, so none gets the token.
  tokenHost: string | undefined;
  takesToken: (host: string) => boolean;
};

// The project's repositories on the forge.
export async function repositoriesOf(repository: Pick<OutsideRepository, 'remotes' | 'setting' | 'addresses' | 'folder' | 'environment'>, { first, isHere, named, tokenHost, takesToken }: ForgeRemotes): Promise<{ base: Repository | null; pushedTo: Repository | null; own: Repository[]; leftOut: Repository[] }> {
  const rank = (remote: string): number => (first.includes(remote) ? first.indexOf(remote) : first.length);
  const remotes = [...repository.remotes].sort((one, other) => rank(one) - rank(other));
  const addresses = await repository.addresses();
  const led = await Promise.all(remotes.map(async (remote) => {
    const address = addresses.find((one) => one.remote === remote && one.isPush)?.address;
    return { remote, at: address === undefined ? null : await onForge(address, repository) };
  }));
  const isOn = (host: string | undefined, at: Repository): boolean => host !== undefined && at.host === hostOf(host);
  const all = led.flatMap(({ remote, at }) => (at === null || !isHere(at) ? [] : [{ remote, at }])).sort((one, other) => Number(isOn(named, other.at)) - Number(isOn(named, one.at)));
  const isTokenHostHere = all.some(({ at }) => isOn(tokenHost, at) && takesToken(at.host));
  const found = isTokenHostHere ? all.filter(({ at }) => isOn(tokenHost, at) || !takesToken(at.host)) : all;
  const base = found[0]?.at ?? null;
  // A branch is pushed to `origin` or the one the person named, and looked for in the base repository. One forge can
  // have another host name for ssh, so its path is read on the base's host. Taking the base itself for it would
  // leave only the branch's name to match, and a colleague can have a branch of that name there.
  const pushRemote = repository.setting('remote.pushdefault') ?? 'origin';
  const origin = all.find(({ remote }) => remote === pushRemote)?.at;
  const pushedTo = origin !== undefined && base !== null ? { ...origin, host: base.host } : base;
  return { base, pushedTo, own: found.map(({ at }) => at), leftOut: all.filter((one) => !found.includes(one)).map(({ at }) => at) };
}

// What the agent has too, without what tells the program where to go, or how to sign in. With colours an answer is no
// JSON, and its secrets would not be found.
export const plainVariables = (known: Record<string, string>): Record<string, string> =>
  ({ ...Object.fromEntries(Object.entries(known).filter(([name]) => !/^(GH|GITHUB|GLAB|GITLAB|GIT)_|^(OAUTH_TOKEN|CI_JOB_TOKEN|DEBUG|PAGER|BROWSER|EDITOR|VISUAL|CLICOLOR|CLICOLOR_FORCE|FORCE_COLOR|COLOR_ENABLED)$/.test(name))), NO_COLOR: '1' });

export async function runForge(program: 'gh' | 'glab', { words, hidesFields }: ForgeRun, { files, folder, environment }: { files: Record<string, string>; folder: string; environment: Record<string, string> }, caller: Caller): Promise<DoorReply> {
  const missing = words.find((word) => typeof word !== 'string' && !Object.hasOwn(files, word.file));
  if (typeof missing === 'object') return { refused: `there is no file ${missing.file}` };
  const child = startOutside({
    program, cwd: folder, environment,
    words: words.map((word, at) => {
      if (typeof word === 'string') return word;
      const copy = path.join(folder, `file-${at}`);
      writeFileSync(copy, files[word.file]);
      return `${word.before}${copy}`;
    }),
  });
  // `glab` waits for a text on its input. What the agent's had is in `files`.
  child.stdin.end();
  return { code: await followed(child, caller, { output: hidesFields ? child.stdout.pipe(hidingFields()) : child.stdout }) };
}
