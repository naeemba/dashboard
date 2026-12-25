import { GITLAB_SIGN_IN } from '../sandbox/sandbox-rules';
import type { Repository } from './address';
import type { DoorReply, ForgeRequest } from './door-protocol';
import { isSame, type ForgeRun, type Refused } from './forge-command';
import { mayHaveSignIn, plainVariables, repositoriesOf, runForge, type ForgeOutside } from './forge-outside';
import { glabRun, isOnGitLab, projectPath, type GlabPlace } from './glab-command';
import { answerOf, type Caller } from './run-outside';

// The order `glab` itself takes remotes in.
const FIRST = ['upstream', 'gitlab', 'origin'];
// GITLAB_SIGN_IN is its sign-in for a person who has it in a variable. It stays in one, so their own settings (a certificate, a
// server without https) hold too: `glab` gives a jq program none of its variables, and glab-command.ts lets it
// go to the project's own GitLab alone.
// Where their settings are, and whether it may report what they use.
const CHOSEN = ['GLAB_CONFIG_DIR', 'GLAB_SEND_TELEMETRY'];

type MergeRequest = { iid: number; source_project_id: number; target_project_id: number };

// The number of the merge request of a worker's own branch. `glab` looks for the name alone, and a branch of the
// same name in somebody's fork is another's.
async function numberOf(branch: string, base: Repository, pushedTo: Repository, ask: (path: string) => Promise<unknown>): Promise<number | Refused> {
  const [open, source] = await Promise.all([
    ask(`${projectPath(base)}/merge_requests?state=opened&per_page=100&source_branch=${encodeURIComponent(branch)}`) as Promise<MergeRequest[]>,
    isSame(base, pushedTo) ? null : ask(projectPath(pushedTo)) as Promise<{ id: number }>,
  ]);
  const own = open.filter((one) => one.source_project_id === (source?.id ?? one.target_project_id));
  if (own.length !== 1) return { refused: `the branch ${branch} has ${own.length === 0 ? 'no open merge request' : 'more than one open merge request, so the project\'s main has to merge it'}` };
  return own[0].iid;
}

export async function runGlab({ words, files, branch }: ForgeRequest, { repository, environment, known, pushing, isGitOpen, mayMerge }: ForgeOutside, caller: Caller): Promise<DoorReply> {
  const { folder } = repository;
  const named = environment.GITLAB_HOST || 'gitlab.com';
  const place: GlabPlace = { ...await repositoriesOf(repository, FIRST, isOnGitLab, named), branch, mayWrite: pushing, mayMerge };
  const run = glabRun(words, files, place);
  if ('refused' in run) return run;
  const isTrusted = mayHaveSignIn(run.repository?.host ?? '', named, place.own, isGitOpen);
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
    const { base, pushedTo } = place;
    const number = base === null || pushedTo === null ? { refused: 'the project has no remote on GitLab' } : await numberOf(word.ownBranch, base, pushedTo, ask);
    if (typeof number === 'object') return number;
    asked.push(String(number));
  }
  return runForge('glab', { ...run, words: asked }, { files, folder, environment: outside }, caller);
}
