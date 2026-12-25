import type { DoorReply, ForgeRequest } from './door-protocol';
import type { ForgeRun, Refused } from './forge-command';
import { mayHaveSignIn, plainVariables, repositoriesOf, runForge, type ForgeOutside } from './forge-outside';
import { glabRun, isOnGitLab, projectPath, type GlabPlace } from './glab-command';
import { answerOf, type Caller } from './run-outside';

// The order `glab` itself takes remotes in.
const FIRST = ['upstream', 'gitlab', 'origin'];
// Its sign-in for a person who has it in a variable. It stays in one, so their own settings (a certificate, a
// server without https) hold too: `glab` gives a jq program none of its variables, and glab-command.ts lets it
// go to the project's own GitLab alone.
const SIGN_IN = ['GITLAB_TOKEN', 'GITLAB_ACCESS_TOKEN', 'OAUTH_TOKEN'];
// Where their settings are, and whether it may report what they use.
const CHOSEN = ['GLAB_CONFIG_DIR', 'GLAB_SEND_TELEMETRY'];

type MergeRequest = { iid: number; source_project_id: number };

// The merge request of a worker's own branch, by its number. `glab` looks for the name alone, and a branch of the
// same name in somebody's fork is another's.
async function byNumber(run: ForgeRun, branch: string, { base, pushedTo }: GlabPlace, ask: (path: string) => Promise<unknown>): Promise<ForgeRun | Refused> {
  if (base === null || pushedTo === null) return { refused: 'the project has no remote on GitLab' };
  const { id } = await ask(projectPath(pushedTo)) as { id: number };
  const open = await ask(`${projectPath(base)}/merge_requests?state=opened&per_page=100&source_branch=${encodeURIComponent(branch)}`) as MergeRequest[];
  const own = open.filter((one) => one.source_project_id === id);
  if (own.length !== 1) return { refused: `the branch ${branch} has ${own.length === 0 ? 'no open merge request' : 'more than one open merge request, so the project\'s main has to merge it'}` };
  return { ...run, words: [...run.words.slice(0, -1), String(own[0].iid)] };
}

export async function runGlab({ words, files, branch }: ForgeRequest, { repository, environment, known, pushing, isGitOpen, mayMerge }: ForgeOutside, caller: Caller): Promise<DoorReply> {
  const { folder } = repository;
  const place: GlabPlace = { ...await repositoriesOf(repository, FIRST, isOnGitLab), branch, mayWrite: pushing, mayMerge };
  let run = glabRun(words, files, place);
  if ('refused' in run) return run;
  const isTrusted = mayHaveSignIn(run.repository?.host ?? '', environment.GITLAB_HOST || 'gitlab.com', place.own, isGitOpen);
  const outside = {
    ...plainVariables(known), ...Object.fromEntries([...(isTrusted ? SIGN_IN : []), ...CHOSEN].flatMap((name) => (environment[name] ? [[name, environment[name]]] : []))),
    ...(run.repository !== null && { GITLAB_HOST: run.repository.host }), GLAB_CHECK_UPDATE: 'false', GLAB_NO_PROMPT: 'true',
  };
  if (run.words[1] === 'merge' && typeof mayMerge === 'object' && mayMerge.ownBranch !== null) {
    run = await byNumber(run, mayMerge.ownBranch, place, async (path) => JSON.parse(await answerOf('glab', ['api', '--', path], { cwd: folder, environment: outside })) as unknown);
    if ('refused' in run) return run;
  }
  return runForge('glab', run, { files, folder, environment: outside }, caller);
}
