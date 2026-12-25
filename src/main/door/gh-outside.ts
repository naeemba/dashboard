import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { configHome } from '../app/config-home';
import { repositoryAt, sshPlace, type Repository } from './address';
import type { DoorReply, DoorRequest } from './door-protocol';
import { ghRun, type MayMerge } from './gh-command';
import type { OutsideRepository } from './outside-repository';
import { answerOf, followed, startOutside, type Caller } from './run-outside';

// Runs a `gh` command of an agent's outside the sandbox, with the person's sign-in. It stands in the empty
// repository made for it, never in the project: `gh` runs git where it stands.

// The order `gh` itself takes remotes in when nobody is there to choose.
const FIRST = ['upstream', 'github', 'origin'];
const rank = (remote: string): number => (FIRST.includes(remote) ? FIRST.indexOf(remote) : FIRST.length);

// `git@work:owner/name`, where the person's ssh settings say what `work` is.
async function onForge(address: string, repository: OutsideRepository): Promise<Repository | null> {
  const found = repositoryAt(address);
  if (found === null || found.host.includes('.') || sshPlace(address) === null) return found;
  const answer = await answerOf('ssh', ['-G', found.host], { cwd: repository.folder, environment: repository.environment }).catch(() => '');
  return { ...found, host: /^hostname (.+)$/m.exec(answer)?.[1].toLowerCase() ?? found.host };
}

// The sign-in as `gh` keeps it, for a person who has it in a variable: `gh ... --jq env` prints every variable
// `gh` has. With none, `gh` finds its own.
function signInFolder({ GH_TOKEN, GITHUB_TOKEN, GH_ENTERPRISE_TOKEN, GITHUB_ENTERPRISE_TOKEN }: Record<string, string>, host: string, within: string): string | null {
  const token = host === 'github.com' || host.endsWith('.ghe.com') ? GH_TOKEN || GITHUB_TOKEN : GH_ENTERPRISE_TOKEN || GITHUB_ENTERPRISE_TOKEN;
  if (!token) return null;
  const folder = path.join(within, 'gh');
  mkdirSync(folder, { mode: 0o700 });
  writeFileSync(path.join(folder, 'hosts.yml'), `${JSON.stringify(host)}:\n    oauth_token: ${JSON.stringify(token)}\n`, { mode: 0o600 });
  return folder;
}

// `known`: the variables the agent has too. `environment` has the sign-in as well.
type GhOutside = { repository: OutsideRepository; environment: Record<string, string>; known: Record<string, string>; pushing: boolean; mayMerge: MayMerge };

export async function runGh({ words, files, branch }: Extract<DoorRequest, { type: 'gh' }>, { repository, environment, known, pushing, mayMerge }: GhOutside, caller: Caller): Promise<DoorReply> {
  const remotes = [...repository.remotes].sort((one, other) => rank(one) - rank(other));
  const led = await Promise.all(remotes.map(async (remote) => {
    const [address] = await repository.addresses(remote, { isPush: true });
    return { remote, at: address === undefined ? null : await onForge(address, repository) };
  }));
  const found = led.flatMap(({ remote, at }) => (at === null ? [] : [{ remote, at }]));
  const base = found[0]?.at ?? null;
  // A branch is pushed to `origin` or the one the person named, and `gh` looks for it in the base repository.
  const pushedTo = found.find(({ remote }) => remote === (repository.setting('remote.pushdefault') ?? 'origin'))?.at ?? base;
  const isFork = base !== null && pushedTo !== null && pushedTo.owner.toLowerCase() !== base.owner.toLowerCase();
  const named = (one: string | null): string | null => (one !== null && isFork ? `${pushedTo.owner}:${one}` : one);
  const run = ghRun(words, files, {
    base, own: found.map(({ at }) => at), branch: named(branch), mayWrite: pushing,
    mayMerge: typeof mayMerge === 'string' ? mayMerge : { ownBranch: named(mayMerge.ownBranch) },
  });
  if ('refused' in run) return run;
  const { folder } = repository;
  const missing = run.words.find((word) => typeof word !== 'string' && !Object.hasOwn(files, word.file));
  if (typeof missing === 'object') return { refused: `there is no file ${missing.file}` };
  // Nothing in it that the agent does not have, as `--jq` can print all of it.
  const plain = Object.fromEntries(Object.entries(known).filter(([name]) => !/^(GH|GITHUB|GIT)_|^(DEBUG|PAGER|BROWSER|EDITOR|VISUAL)$/.test(name)));
  const host = run.repository?.host ?? 'github.com';
  const signIn = signInFolder(environment, host, folder);
  return {
    code: await followed(startOutside({
      program: 'gh', cwd: folder,
      words: run.words.map((word, at) => {
        if (typeof word === 'string') return word;
        const copy = path.join(folder, `file-${at}`);
        writeFileSync(copy, files[word.file]);
        return `${word.before}${copy}`;
      }),
      environment: {
        ...plain, GH_CONFIG_DIR: signIn ?? environment.GH_CONFIG_DIR ?? path.join(configHome(environment, environment.HOME), 'gh'),
        GH_HOST: host, ...(run.repository !== null && { GH_REPO: `${host}/${run.repository.owner}/${run.repository.name}` }),
        GH_PROMPT_DISABLED: '1', GH_NO_UPDATE_NOTIFIER: '1', GH_NO_EXTENSION_UPDATE_NOTIFIER: '1',
      },
    }), caller),
  };
}
