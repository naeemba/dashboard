import { repositoryAt, type Repository } from './address';
import { PUSHING_OFF } from './door-protocol';
import {
  branchWords, filesOf, isAddress, mergeRefusal, methodOf, nameOf, ownRefusal, queriesOf, readCommand, valuesOf, wordOf, OPENS_PROGRAM, REFUSED_BY_BOTH,
  type Command, type Forge, type ForgePlace, type ForgeRun, type Read, type Refused,
} from './forge-command';
import { graphqlRefusal } from './graphql';
import { hideInFlags, secretFieldRefusal } from './secret-fields';

// Which `gh` commands the app runs for an agent, and the words it runs each with.

const READING = 'json jq:q template:t';
const SEARCH: Command = {
  isSearch: true, switches: 'draft merged include-prs archived',
  values: `${READING} limit:L repo:R state author assignee label owner sort order match merged-at created updated closed base:B head:H involves mentions commenter reviewed-by review-requested review checks language extension filename milestone app`,
};
const EDIT = 'title:t body:b milestone:m add-label remove-label add-assignee remove-assignee add-project remove-project';

const API: Command = { isApi: true, values: `method:X jq:q template:t header:H preview:p raw-field:f field:F`, files: 'input', switches: 'paginate slurp silent include:i' };
const COMMANDS: Record<string, Command> = {
  api: API,
  'pr create': { writes: true, branchFlag: { name: 'head', unless: [] }, values: 'title:t body:b base:B head:H label:l reviewer:r assignee:a milestone:m project:p', files: 'body-file:F', switches: 'draft:d no-maintainer-edit dry-run' },
  'pr view': { without: 'branch', values: READING, switches: 'comments:c' },
  'pr list': { values: `${READING} state:s limit:L head:H base:B author:A assignee:a label:l search:S app`, switches: 'draft:d' },
  'pr checks': { without: 'branch', values: `${READING} interval:i`, switches: 'watch fail-fast required' },
  'pr diff': { without: 'branch', values: 'color exclude:e', switches: 'name-only patch' },
  'pr comment': { without: 'branch', writes: true, values: 'body:b', files: 'body-file:F', switches: 'edit-last delete-last create-if-none yes' },
  'pr edit': { without: 'branch', writes: true, values: `${EDIT} base:B add-reviewer remove-reviewer`, files: 'body-file:F', switches: 'remove-milestone' },
  'pr ready': { without: 'branch', writes: true, switches: 'undo' },
  'pr close': { without: 'branch', writes: true, values: 'comment:c' },
  'pr reopen': { without: 'branch', writes: true, values: 'comment:c' },
  'pr review': { without: 'branch', writes: true, values: 'body:b', files: 'body-file:F', switches: 'approve:a request-changes:r comment:c' },
  'pr merge': { without: 'branch', writes: true, values: 'match-head-commit subject:t body:b', files: 'body-file:F', switches: 'merge:m squash:s rebase:r delete-branch:d auto disable-auto' },
  'issue create': { writes: true, values: 'title:t body:b label:l assignee:a milestone:m project:p', files: 'body-file:F' },
  'issue view': { values: READING, switches: 'comments:c' },
  'issue list': { values: `${READING} state:s limit:L author:A assignee:a label:l search:S milestone:m mention app` },
  'issue comment': { writes: true, values: 'body:b', files: 'body-file:F', switches: 'edit-last delete-last create-if-none yes' },
  'issue edit': { writes: true, values: EDIT, files: 'body-file:F', switches: 'remove-milestone' },
  'issue close': { writes: true, values: 'comment:c reason:r' },
  'issue reopen': { writes: true, values: 'comment:c' },
  'run view': { values: `${READING} job:j attempt:a`, switches: 'log log-failed verbose:v exit-status' },
  'run list': { values: `${READING} limit:L branch:b workflow:w commit:c status:s event:e user:u created`, switches: 'all:a' },
  'run watch': { values: 'interval:i', switches: 'exit-status compact' },
  'run rerun': { writes: true, values: 'job:j', switches: 'failed debug:d' },
  'run cancel': { writes: true, switches: 'force' },
  'workflow list': { values: `${READING} limit:L`, switches: 'all:a' },
  'workflow view': { values: 'ref:r', switches: 'yaml:y' },
  'workflow run': { writes: true, values: 'ref:r raw-field:f' },
  'repo view': { without: 'repository', values: `${READING} branch:b` },
  'release list': { values: `${READING} limit:L order:O`, switches: 'exclude-drafts exclude-pre-releases' },
  'release view': { values: READING },
  'label list': { values: `${READING} limit:L search:S sort order` },
  'search prs': SEARCH, 'search issues': SEARCH, 'search repos': SEARCH, 'search code': SEARCH, 'search commits': SEARCH,
};

const SHOWS_SIGN_IN = 'shows or changes the person\'s sign-in, which stays hidden from agents. Commands such as `gh pr create` work without it';
const REFUSED: Record<string, string> = {
  ...REFUSED_BY_BOTH,
  auth: SHOWS_SIGN_IN, config: SHOWS_SIGN_IN, 'ssh-key': SHOWS_SIGN_IN, 'gpg-key': SHOWS_SIGN_IN, secret: SHOWS_SIGN_IN,
  extension: 'runs a program', codespace: 'runs a program', browse: OPENS_PROGRAM,
  'pr checkout': 'runs git. Use `git fetch origin pull/<number>/head:<branch>` and `git switch <branch>`',
};
const REFUSED_FLAGS: Record<string, string> = {
  web: OPENS_PROGRAM, w: OPENS_PROGRAM, editor: OPENS_PROGRAM, e: OPENS_PROGRAM,
  fill: 'reads the commits, which `gh` cannot see where the app runs it. Give --title and --body', f: 'is not known here. Give --title and --body',
  verbose: 'shows how the request is signed in', hostname: 'names another forge than the project\'s',
  cache: 'keeps the answer on the disk, with the secrets in it. Leave it out',
};

const ONLY_ON = 'the app lets `gh` read there, but of the GitHub Enterprise servers it changes something only on';
const GH: Forge = { name: 'GitHub', request: 'pull request', hostVariable: 'GH_HOST', onlyOn: ONLY_ON, commands: COMMANDS, refused: REFUSED, refusedFlags: REFUSED_FLAGS };

// Run by GitHub itself, where a token for GitHub Enterprise Server never goes.
export const isGitHubs = (host: string): boolean => host === 'github.com' || host.endsWith('.ghe.com');
// GitHub has no group below another.
export const isOnGitHub = ({ owner }: Repository): boolean => !owner.includes('/');

// `owner/name` is on the project's own forge.
function namedRepository(text: string, base: Repository | null): Repository | null {
  const parts = /^(?:([\w.:-]+)\/)?([\w.-]+)\/([\w.-]+)$/.exec(text);
  if (parts === null) {
    const at = repositoryAt(text);
    return at !== null && isOnGitHub(at) ? at : null;
  }
  return { host: (parts[1] ?? base?.host ?? 'github.com').toLowerCase(), owner: parts[2], name: parts[3] };
}

function numberedAt(address: string): { repository: Repository; number: string } | null {
  const [, host, owner, name, number] = /^https:\/\/([\w.:-]+)\/([\w.-]+)\/([\w.-]+)\/(?:pull|issues)\/(\d+)\/?$/.exec(address) ?? [];
  return host === undefined || [owner, name].some((part) => /^\.+$/.test(part)) ? null : { repository: { host: host.toLowerCase(), owner, name }, number };
}

const NO_REPOSITORY = 'the project has no remote on GitHub. Name a repository with --repo <owner>/<name>';

// `--template` and `--jq` read no file, and `gh` hands a jq program its own variables: gh-outside.ts gives it
// none that the agent does not have.
export function ghRun(words: readonly string[], files: Readonly<Record<string, string>>, place: ForgePlace): ForgeRun | Refused {
  const found = readCommand(GH, words);
  if ('refused' in found) return found;
  const { said, command, read } = found;
  if (command.isApi) return apiRun(read, files, place);
  const named = command.isSearch ? undefined : read.flags.findLast(({ name }) => name === 'repo')?.value;
  let repository = typeof named === 'string' ? namedRepository(named, place.base) : place.base;
  if (typeof named === 'string' && repository === null) return { refused: `${named} is not a repository` };
  let positional = [...read.positional];
  if (positional.length === 0 && command.without === 'branch') {
    if (place.branch === null) return { refused: 'name the pull request: the agent is on no branch' };
    positional.push(place.branch);
  }
  if (command.writes) {
    if (!place.mayWrite) return { refused: PUSHING_OFF };
    const refusal = said === 'pr merge' ? mergeRefusal(GH, positional, repository, place) : null;
    if (refusal !== null) return { refused: refusal };
    // An address can name a pull request anywhere. `gh` gets only the number and the repository looked at here,
    // since it could read an odd address in another way.
    if (positional.some(isAddress)) {
      const at = positional.length === 1 ? numberedAt(positional[0]) : null;
      if (at === null) return { refused: 'name one pull request or issue, by its number or as https://<host>/<owner>/<name>/pull/<number>' };
      repository = at.repository;
      positional = [at.number];
    }
    if (repository === null) return { refused: NO_REPOSITORY };
    const elsewhere = ownRefusal(repository, place, GH);
    if (elsewhere !== null) return { refused: elsewhere };
  }
  if (command.without === 'repository') {
    if (positional.length === 0 && repository !== null) positional.push(`${repository.owner}/${repository.name}`);
  } else if (!command.isSearch && repository === null) return { refused: NO_REPOSITORY };
  const ofBranch = branchWords(found, place.branch);
  if ('refused' in ofBranch) return ofBranch;
  return {
    // `--json` has only the fields `gh` lists, and none is a secret.
    repository, hidesFields: false,
    words: [
      ...said.split(' '),
      ...read.flags.filter(({ name }) => command.isSearch || name !== 'repo').map((flag) => wordOf(command, flag)),
      ...ofBranch,
      ...(repository !== null && !command.isSearch && command.without !== 'repository' ? [`--repo=${nameOf(repository)}`] : []),
      ...(positional.length === 0 ? [] : ['--', ...positional]),
    ],
  };
}

// What an agent may change through `gh api`, below `repos/<owner>/<name>/`. Not on it: whatever gives somebody
// access (keys, hooks, secrets, collaborators), the repository itself, and a merge.
const MAY_CHANGE = [
  /^pulls(\/\d+)?$/, /^pulls\/\d+\/(comments|reviews|requested_reviewers)(\/.*)?$/, /^pulls\/comments\/.*$/,
  /^issues(\/\d+)?$/, /^issues\/\d+\/(comments|labels|assignees|reactions)(\/.*)?$/, /^issues\/comments\/.*$/,
  /^commits\/[\w./-]+\/comments$/, /^actions\/runs\/\d+\/(rerun|rerun-failed-jobs|cancel)$/,
];
// Another could ask the forge for a different method than the one looked at here.
const HEADERS = /^(accept|content-type|x-github-api-version)\s*:/i;

// Files, logs and archives, which come as they are: a file can have `"token": "x"` in it. A path with anything odd
// in it is not one of these.
const AS_IT_IS = /^repos\/[\w.-]+\/[\w.-]+\/(contents|readme|git\/blobs|tarball|zipball|actions\/(runs|jobs|artifacts)\/\d+\/(logs|zip))(\/[\w./@+-]*)?(\?.*)?$/s;

// These come as text or as a file only with that header. GitHub answers JSON to another spelling of it, and to what
// is below a commit, such as its pull requests, whatever the header.
const AS_ASKED: { path: RegExp; accept: RegExp }[] = [
  { path: /^repos\/[\w.-]+\/[\w.-]+\/(pulls\/\d+|commits\/[\w.@+-]+|compare\/[\w./@:+-]+)(\?.*)?$/s, accept: /^[Aa]ccept: *application\/vnd\.github\.(v3\.)?(diff|patch)$/ },
  { path: /^repos\/[\w.-]+\/[\w.-]+\/releases\/assets\/\d+(\?.*)?$/s, accept: /^[Aa]ccept: *application\/octet-stream$/ },
];
function isAskedAsItIs(read: Read, path: string): boolean {
  const [accept = '', ...more] = valuesOf(read, 'header').filter((one) => /^accept/i.test(one));
  return methodOf(read) === 'GET' && more.length === 0 && valuesOf(read, 'preview').length === 0 && AS_ASKED.some((one) => one.path.test(path) && one.accept.test(accept));
}

// Without a part that leads somewhere else than it says.
const isPlainPath = (path: string): boolean => !path.replace(/\?.*$/s, '').split('/').some((part) => /^\.{0,2}$/.test(part));

// Takes its repository from the path.
function apiRun(read: Read, files: Readonly<Record<string, string>>, place: ForgePlace): ForgeRun | Refused {
  const { flags, positional: [address, ...more] } = read;
  if (address === undefined || more.length > 0) return { refused: 'gh api takes one path' };
  const header = valuesOf(read, 'header').find((one) => !HEADERS.test(one));
  if (header !== undefined) return { refused: `the header ${header.split(':')[0]} is not one the app sends for agents` };
  const { base } = place;
  const path = address.replace(/^\//, '').replaceAll('{owner}', base?.owner ?? '{owner}').replaceAll('{repo}', base?.name ?? '{repo}').replaceAll('{branch}', place.branch?.replace(/^.*:/, '') ?? '{branch}');
  if (path.includes('://') || path.startsWith('/')) return { refused: 'gh api takes a path such as repos/{owner}/{repo}/pulls, not an address' };
  const method = methodOf(read);
  const isGraphql = path === 'graphql';
  const refusal = isGraphql ? queryRefusal(read, files, place) : method === 'GET' || method === 'HEAD' ? null : changeRefusal(path, method, place);
  if (refusal !== null) return { refused: refusal };
  const isAsItIs = isGraphql || (isPlainPath(path) && (AS_IT_IS.test(path) || isAskedAsItIs(read, path)));
  // It runs inside `gh` as a jq program does, but nothing can be put before it that hides a field.
  if (!isAsItIs && valuesOf(read, 'template').length > 0) return { refused: 'gh api --template can show a secret in the answer under another name. Use --jq' };
  const { flags: asked, hidesFields } = isAsItIs ? { flags, hidesFields: false } : hideInFlags(flags);
  return {
    repository: base, hidesFields,
    words: ['api', ...asked.map((flag) => wordOf(API, flag)), '--', path],
  };
}

function changeRefusal(path: string, method: string, place: ForgePlace): string | null {
  const { base, mayWrite } = place;
  if (!mayWrite) return PUSHING_OFF;
  const [, owner, name, rest = ''] = /^repos\/([\w.-]+)\/([\w.-]+)\/([\w./-]+)$/.exec(path) ?? [];
  if (owner === undefined || !isPlainPath(path) || !MAY_CHANGE.some((one) => one.test(rest))) {
    return `the app does not send ${method} ${path} for agents. It changes pull requests, issues, their comments and reviews, and runs, below repos/{owner}/{repo}/`;
  }
  return ownRefusal({ host: base?.host ?? 'github.com', owner, name }, place, GH);
}

// The codes that let an owner in when the enterprise's identity provider is down.
const SECRET_FIELD = /^recoveryCodes$/;
function queryRefusal(read: Read, files: Readonly<Record<string, string>>, { mayWrite }: ForgePlace): string | null {
  const queries = queriesOf(read, files);
  if (queries === null) return 'gh api graphql needs its query as -f query=\'...\', or as JSON with --input';
  return queries.flatMap((query) => [graphqlRefusal(query, mayWrite), secretFieldRefusal(query, SECRET_FIELD)]).find((refusal) => refusal !== null) ?? null;
}

// The files the words name, for the helper to read where the agent is.
export function ghFiles(words: readonly string[]): string[] {
  const found = readCommand(GH, words);
  return 'refused' in found ? [] : filesOf(found);
}
