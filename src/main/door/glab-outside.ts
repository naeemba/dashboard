import { GITLAB_SIGN_IN } from '../sandbox/sandbox-rules';
import type { Repository } from './address';
import type { DoorReply, ForgeRequest } from './door-protocol';
import { isSame, type ForgeRun, type Refused } from './forge-command';
import { hostOfToken, mayHaveSignIn, plainVariables, repositoriesOf, runForge, type ForgeOutside } from './forge-outside';
import { glabRun, isOnGitLab, projectPath, type GlabPlace, type OwnBranch } from './glab-command';
import { answerOf, type Caller } from './run-outside';

// The order `glab` itself takes remotes in.
const FIRST = ['upstream', 'gitlab', 'origin'];
// Where their settings are, and whether it may report what they use.
const CHOSEN = ['GLAB_CONFIG_DIR', 'GLAB_SEND_TELEMETRY'];

type MergeRequest = { iid: number; source_project_id: number; target_project_id: number };

const listed = new Intl.ListFormat('en');

// The number of the merge request of the agent's own branch in `target`. `glab` looks for the name alone, and a
// branch of the same name in somebody's fork is another's.
export async function numberOf({ ownBranch, state }: OwnBranch, target: Repository, pushedTo: Repository, ask: (path: string) => Promise<unknown>): Promise<number | Refused> {
  const [found, source] = await Promise.all([
    ask(`${projectPath(target)}/merge_requests?state=${state}&per_page=100&source_branch=${encodeURIComponent(ownBranch)}`) as Promise<MergeRequest[]>,
    isSame(target, pushedTo) ? null : ask(projectPath(pushedTo)) as Promise<{ id: number }>,
  ]);
  const own = found.filter((one) => one.source_project_id === (source?.id ?? one.target_project_id));
  if (own.length === 1) return own[0].iid;
  const kind = `${state === 'opened' ? 'open' : 'closed'} merge request`;
  return { refused: `the branch ${ownBranch} has ${own.length === 0 ? `no ${kind}` : `more than one ${kind}: ${listed.format(own.map(({ iid }) => String(iid)))}`}` };
}

export async function runGlab({ words, files, branch }: ForgeRequest, { repository, environment, known, pushing, isGitOpen, mayMerge }: ForgeOutside, caller: Caller): Promise<DoorReply> {
  const { folder } = repository;
  const named = environment.GITLAB_HOST || 'gitlab.com';
  const remotes = await repositoriesOf(repository, { first: FIRST, isHere: isOnGitLab, named: environment.GITLAB_HOST, tokenHost: hostOfToken(environment, GITLAB_SIGN_IN, named), takesToken: () => true });
  const place: GlabPlace = { ...remotes, branch, mayWrite: pushing, mayMerge };
  const run = glabRun(words, files, place);
  if ('refused' in run) return run;
  const isTrusted = mayHaveSignIn(run.repository?.host ?? '', named, place.own, isGitOpen);
  // In a variable, unlike for `gh`: in a file of its own the person's other settings would be lost (sandbox-decision-7).
  const outside = {
    ...plainVariables(known), ...Object.fromEntries([...(isTrusted ? GITLAB_SIGN_IN : []), ...CHOSEN].flatMap((name) => (environment[name] ? [[name, environment[name]]] : []))),
    ...(run.repository !== null && { GITLAB_HOST: run.repository.host }), GLAB_CHECK_UPDATE: 'false', GLAB_NO_PROMPT: 'true',
  };
  const ask = async (path: string): Promise<unknown> => JSON.parse(await answerOf('glab', ['api', '--', path], { cwd: folder, environment: outside }));
  const asked: ForgeRun['words'] = [];
  for (const word of run.words) {
    if (typeof word === 'string' || 'file' in word) {
      asked.push(word);
      continue;
    }
    const number = run.repository === null || place.pushedTo === null ? { refused: 'the project has no remote on GitLab' } : await numberOf(word, run.repository, place.pushedTo, ask);
    if (typeof number === 'object') return number;
    asked.push(String(number));
  }
  return runForge('glab', { ...run, words: asked }, { files, folder, environment: outside }, caller);
}
