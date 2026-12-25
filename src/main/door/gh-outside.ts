import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { configHome } from '../app/config-home';
import type { DoorReply, ForgeRequest } from './door-protocol';
import { isSame, nameOf } from './forge-command';
import { hostOfToken, mayHaveSignIn, plainVariables, repositoriesOf, runForge, type ForgeOutside } from './forge-outside';
import { ghRun, isGitHubs, isOnGitHub } from './gh-command';
import type { Caller } from './run-outside';

// The order `gh` itself takes remotes in when nobody is there to choose.
const FIRST = ['upstream', 'github', 'origin'];

// The sign-in as `gh` keeps it, for a person who has it in a variable: `gh ... --jq env` prints every variable
// `gh` has. With none, `gh` finds its own. The agent names the host, and one that is neither GitHub's nor the
// project's could be anybody's.
function signInFolder({ GH_TOKEN, GITHUB_TOKEN, GH_ENTERPRISE_TOKEN, GITHUB_ENTERPRISE_TOKEN }: Record<string, string>, host: string, isTrusted: boolean, within: string): string | null {
  const token = isGitHubs(host) ? GH_TOKEN || GITHUB_TOKEN
    : isTrusted ? GH_ENTERPRISE_TOKEN || GITHUB_ENTERPRISE_TOKEN : undefined;
  if (!token) return null;
  const folder = path.join(within, 'gh');
  mkdirSync(folder, { mode: 0o700 });
  writeFileSync(path.join(folder, 'hosts.yml'), `${JSON.stringify(host)}:\n    oauth_token: ${JSON.stringify(token)}\n`, { mode: 0o600 });
  return folder;
}

export async function runGh({ words, files, branch }: ForgeRequest, { repository, environment, known, pushing, isGitOpen, mayMerge }: ForgeOutside, caller: Caller): Promise<DoorReply> {
  const { base, pushedTo, own, leftOut } = await repositoriesOf(repository, {
    first: FIRST, isHere: isOnGitHub, named: environment.GH_HOST,
    tokenHost: hostOfToken(environment, ['GH_ENTERPRISE_TOKEN', 'GITHUB_ENTERPRISE_TOKEN'], environment.GH_HOST), takesToken: (host) => !isGitHubs(host),
  });
  const isFork = base !== null && pushedTo !== null && !isSame(pushedTo, base);
  const named = (one: string | null): string | null => (one !== null && isFork ? `${pushedTo.owner}:${one}` : one);
  const run = ghRun(words, files, {
    base, own, leftOut, branch: named(branch), mayWrite: pushing,
    mayMerge: typeof mayMerge === 'string' ? mayMerge : { ownBranch: named(mayMerge.ownBranch) },
  });
  if ('refused' in run) return run;
  const { folder } = repository;
  const host = run.repository?.host ?? 'github.com';
  return runForge('gh', run, {
    files, folder,
    environment: {
      ...plainVariables(known), GH_CONFIG_DIR: signInFolder(environment, host, mayHaveSignIn(host, environment.GH_HOST, own, isGitOpen), folder) ?? environment.GH_CONFIG_DIR ?? path.join(configHome(environment, environment.HOME), 'gh'),
      GH_HOST: host, ...(run.repository !== null && { GH_REPO: nameOf(run.repository) }),
      GH_PROMPT_DISABLED: '1', GH_NO_UPDATE_NOTIFIER: '1', GH_NO_EXTENSION_UPDATE_NOTIFIER: '1',
    },
  }, caller);
}
