import { isRecord } from '../../shared/app/is-record';
import { forgeOfUrl } from '../app/forge';
import { parsedJson } from '../app/parsed-json';
import { repositoryAt, type Repository } from './address';
import { PUSHING_OFF } from './door-protocol';
import {
  branchWords, fileOf, filesOf, isAddress, leftOutRefusal, mergeRefusal, methodOf, nameOf, ownRefusal, queriesOf, readCommand, takesInput, valuesOf, wordOf, OPENS_PROGRAM, REFUSED_BY_BOTH,
  type Command, type Forge, type ForgePlace, type ForgeRun, type Read, type Refused, type Said,
} from './forge-command';
import { PUSH } from './git-words';
import { graphqlRefusal } from './graphql';
import { hideInFlags, secretFieldRefusal } from './secret-fields';

// Which `glab` commands the app runs for an agent, and the words it runs each with.

const SHOWN = 'jq output:F';
const PAGES = 'page:p per-page:P';
const DESCRIPTION = 'title:t description:d label:l assignee:a milestone:m';
const JOB: Command = { values: 'branch:b pipeline-id:p', branchFlag: { name: 'branch', unless: ['pipeline-id'] } };
const NOTE: Command = { writes: true, without: 'branch', readsInput: true, values: 'message:m' };

const API: Command = { isApi: true, values: 'method:X jq output header:H raw-field:f field:F hostname', files: 'input', switches: 'paginate silent include:i' };
const COMMANDS: Record<string, Command> = {
  api: API,
  'mr create': {
    writes: true, branchFlag: { name: 'source-branch', unless: [] }, files: 'description-file',
    values: `${DESCRIPTION} source-branch:s target-branch:b reviewer merge-after`,
    switches: 'draft wip yes:y no-editor push remove-source-branch squash-before-merge allow-collaboration',
  },
  'mr view': { without: 'branch', values: `${SHOWN} ${PAGES}`, switches: 'comments:c resolved unresolved system-logs:s' },
  'mr list': {
    values: `${SHOWN} ${PAGES} assignee:a author reviewer:r label:l not-label milestone:m order:o sort:S search source-branch:s target-branch:t created-after created-before`,
    switches: 'all:A closed:c merged:M draft:d not-draft',
  },
  'mr diff': { without: 'branch', values: 'color', switches: 'raw' },
  'mr note': { ...NOTE, switches: 'unique' },
  'mr note create': { ...NOTE, values: 'message:m file line old-line reply', switches: 'internal resolvable unique' },
  'mr note list': { without: 'branch', values: `${SHOWN} file state type:t` },
  'mr note resolve': { without: 'branch', writes: true, after: 1 },
  'mr note reopen': { without: 'branch', writes: true, after: 1 },
  'mr update': {
    without: 'branch', writes: true, files: 'description-file', values: `${DESCRIPTION} unlabel:u reviewer target-branch state merge-after`,
    switches: 'draft ready:r yes:y unassign remove-source-branch squash-before-merge lock-discussion unlock-discussion',
  },
  'mr close': { without: 'branch', writes: true },
  'mr reopen': { without: 'branch', writes: true },
  'mr approve': { without: 'branch', writes: true, values: 'sha:s' },
  'mr revoke': { without: 'branch', writes: true },
  'mr approvers': { without: 'branch', values: SHOWN },
  'mr merge': { without: 'branch', writes: true, values: 'message:m sha squash-message', switches: 'auto-merge rebase:r remove-source-branch:d skip-ci squash:s yes:y' },
  'issue create': { writes: true, values: `${DESCRIPTION} due-date weight:w`, files: 'description-file', switches: 'confidential:c no-editor yes:y' },
  'issue view': { values: `${SHOWN} ${PAGES}`, switches: 'comments:c system-logs:s' },
  'issue list': {
    values: `jq output:O output-format:F ${PAGES} assignee:a author label:l not-assignee not-author not-label milestone:m issue-type:t in order sort:s search created-after created-before updated-after updated-before`,
    switches: 'all:A closed:c confidential:C',
  },
  'issue note': { writes: true, readsInput: true, values: 'message:m', switches: 'internal' },
  'issue update': { writes: true, values: `${DESCRIPTION} unlabel:u due-date weight:w`, files: 'description-file', switches: 'confidential:c public:p unassign lock-discussion unlock-discussion' },
  'issue close': { writes: true },
  'issue reopen': { writes: true },
  'ci status': { ...JOB, values: `${JOB.values} ${SHOWN} fail-on-manual`, switches: 'live:l compact:c wait:w' },
  'ci get': {
    values: `${SHOWN} branch:b pipeline-id:p merge-request status:s`, switches: 'with-job-details:d',
    branchFlag: { name: 'branch', unless: ['pipeline-id', 'merge-request'] },
  },
  'ci list': { values: `${SHOWN} ${PAGES} name:n order:o ref:r scope sha sort source status:s updated-after:a updated-before:b username:u`, switches: 'yaml-errors:y' },
  'ci trace': JOB,
  'ci retry': { ...JOB, writes: true },
  'ci trigger': { ...JOB, writes: true },
  'ci run': { writes: true, values: 'branch:b input:i variables variables-env', switches: 'mr', branchFlag: { name: 'branch', unless: [] } },
  'ci cancel job': { writes: true, switches: 'dry-run force:f' },
  'ci cancel pipeline': { writes: true, switches: 'dry-run' },
  'repo view': { without: 'repository', values: `${SHOWN} branch:b` },
};

const SHOWS_SIGN_IN = 'shows or changes the person\'s sign-in, which stays hidden from agents. Commands such as `glab mr create` work without it';
const SHOWS_SECRETS = 'shows or changes secrets of the project';
const REFUSED: Record<string, string> = {
  ...REFUSED_BY_BOTH,
  auth: SHOWS_SIGN_IN, config: SHOWS_SIGN_IN, token: SHOWS_SIGN_IN, 'ssh-key': SHOWS_SIGN_IN, 'gpg-key': SHOWS_SIGN_IN, 'deploy-key': SHOWS_SIGN_IN,
  variable: SHOWS_SECRETS, securefile: SHOWS_SECRETS,
  'mr checkout': 'runs git. Use `git fetch origin merge-requests/<number>/head:<branch>` and `git switch <branch>`',
  'mr note draft': 'is not run for agents. Use `glab mr note create`', 'mr note delete': 'is not run for agents',
  'ci view': 'draws a screen. Use `glab ci status` or `glab ci get`',
};
const FROM_COMMITS = 'reads the commits, which `glab` cannot see where the app runs it. Give --title and --description';
const REFUSED_FLAGS: Record<string, string> = {
  web: OPENS_PROGRAM, w: OPENS_PROGRAM, fill: FROM_COMMITS, 'fill-commit-body': FROM_COMMITS, 'fill-title': FROM_COMMITS, 'fill-description': FROM_COMMITS,
  'auto-merge': 'merges. Use `glab mr merge`', template: 'can name a file of the person\'s. Give the text with --description-file',
  head: 'is named by the app: the project the branch is pushed to', 'with-variables': SHOWS_SECRETS,
};
const GLAB: Forge = { name: 'GitLab', request: 'merge request', hostVariable: 'GITLAB_HOST', onlyOn: 'the app runs `glab` only on', commands: COMMANDS, refused: REFUSED, refusedFlags: REFUSED_FLAGS };

// `pushedTo`: the project the agent's branch is in, the fork where there is one.
export type GlabPlace = ForgePlace & { pushedTo: Repository | null };

// `ownBranch`: in place of the merge request of the agent's own branch, for its number (glab-outside.ts).
export type OwnBranch = { ownBranch: string; state: 'opened' | 'closed' };
export type GlabRun = Omit<ForgeRun, 'words'> & { words: (ForgeRun['words'][number] | OwnBranch)[] };

// Its groups can stand in each other, so an owner can have slashes.
export const isOnGitLab = ({ host }: Repository): boolean => forgeOfUrl(host) === 'gitlab';
const pathOf = ({ owner, name }: Repository): string => `${owner}/${name}`;
export const projectPath = (repository: Repository): string => `projects/${encodeURIComponent(pathOf(repository))}`;

function namedRepository(text: string, { base, own, leftOut }: GlabPlace): Repository | null {
  if (!/^[\w.-]+(:\d+)?(\/[\w.-]+)+$/.test(text)) return repositoryAt(text);
  const [first, ...rest] = text.split('/');
  const host = [...own, ...leftOut].find((one) => one.host === first.toLowerCase())?.host;
  const parts = host === undefined ? [first, ...rest] : rest;
  const name = parts.pop();
  const at = host ?? base?.host;
  return name === undefined || parts.length === 0 || at === undefined ? null : { host: at, owner: parts.join('/'), name };
}

const KINDS: Record<string, string> = { mr: 'merge_requests', issue: '(?:issues|work_items)', ci: 'jobs' };
function numberedAt(address: string, noun: string): { repository: Repository; number: string } | null {
  const [, host, owner, name, number] = new RegExp(String.raw`^https?://([\w.:-]+)/([\w./-]+)/([\w.-]+)/-/${KINDS[noun]}/(\d+)/?(?:#\w*)?$`).exec(address) ?? [];
  return host === undefined || `${owner}/${name}`.split('/').some((part) => /^\.*$/.test(part)) ? null : { repository: { host: host.toLowerCase(), owner, name }, number };
}

const NO_REPOSITORY = 'the project has no remote on GitLab, and the app runs `glab` only for a GitLab the project has a remote on';
// A sign-in kept in a variable goes to whatever host a command names, so it names none but the project's own.
function hostRefusal(host: string, place: GlabPlace): string | null {
  const { own, leftOut } = place;
  if (own.length === 0) return NO_REPOSITORY;
  if (own.some((one) => one.host === host)) return null;
  if (leftOut.some((one) => one.host === host)) return leftOutRefusal(host, place, GLAB);
  return `the app runs \`glab\` only on the GitLab of this project, ${[...new Set(own.map((one) => one.host))].join(' and ')}, and not on ${host}`;
}

// GitLab runs a line such as `/merge` in a comment or a description as a command: it merges, or moves an issue to
// another project, past every check here. Which there are grows with GitLab, so none goes through.
const QUICK_ACTION = 'has a line that GitLab runs as a command (`/merge`, `/label`). Use the glab command for it, or put the word in backticks';
function hasQuickAction(text: string): boolean {
  // GitLab takes these away before it looks. No pattern below goes over a line's end: a text of empty lines would
  // hold up the runner for seconds.
  const lines = text.replaceAll('\r', '');
  if (/^[^\S\n\u2028\u2029]*\/[a-z]\w*(?=\s|$)/im.test(lines)) return true;
  if (!/^\s*[[{]/.test(lines)) return false;
  const written = lines.replace(/\\(?:u([\da-f]{4})|(.))/gis, (_, code: string | undefined, letter: string) =>
    (code === undefined ? { n: '\n', r: '', t: '\t', f: '\f' }[letter] ?? letter : String.fromCharCode(Number.parseInt(code, 16)))).replaceAll('\r', '');
  return /(?:^|")[^\S\n\u2028\u2029]*\/[a-z]\w*(?=\s|"|$)/im.test(written);
}
function textRefusal({ read, command }: Pick<Said, 'read' | 'command'>, files: Readonly<Record<string, string>>): string | null {
  const withText = read.flags.find((flag) => {
    const { value } = flag;
    if (value === null) return false;
    const file = fileOf(command, flag)?.file;
    const text = file !== undefined ? files[file] ?? '' : command.isApi ? value.replace(/^[^=]*=/, '') : value;
    return hasQuickAction(text);
  });
  return withText === undefined ? null : `--${withText.name} ${QUICK_ACTION}`;
}

export function glabRun(words: readonly string[], files: Readonly<Record<string, string>>, place: GlabPlace): GlabRun | Refused {
  const found = readCommand(GLAB, words);
  if ('refused' in found) return found;
  const { said, command, read } = found;
  const showsVariables = valuesOf(read, 'jq').some((one) => /\benv\b/i.test(one));
  if (showsVariables) return { refused: '--jq env shows the variables `glab` has, and the sign-in can be one' };
  if (command.isApi) return apiRun(read, files, place);
  const named = valuesOf(read, 'repo').at(-1);
  let repository = named === undefined ? place.base : namedRepository(named, place);
  if (named !== undefined && repository === null) return { refused: `${named} is not a repository` };
  let positional = [...read.positional];
  const isBranchMissing = positional.length <= (command.after ?? 0) && command.without === 'branch';
  if (isBranchMissing) {
    if (place.branch === null) return { refused: 'name the merge request: the agent is on no branch' };
    positional.unshift(place.branch);
  }
  if (command.writes) {
    if (!place.mayWrite) return { refused: PUSHING_OFF };
    if (read.flags.some(({ name, value }) => name === PUSH && value !== 'false')) return { refused: '--push runs git. Push first, with `git push`' };
    if (valuesOf(read, 'description').includes('-')) return { refused: '--description - opens an editor. Use --description-file -' };
    if (takesInput(found)) {
      if ((files['-'] ?? '').trim() === '') return { refused: 'give the text with --message, or on the input' };
      read.flags.push({ name: 'message', value: files['-'] });
    }
    const refusal = (said === 'mr merge' ? mergeRefusal(GLAB, positional, repository, place) : null) ?? textRefusal(found, files);
    if (refusal !== null) return { refused: refusal };
  }
  // An address can lead anywhere, and `glab` goes there with the sign-in. It gets only the number.
  if (command.without !== 'repository' && positional.some(isAddress)) {
    const [address, ...more] = positional;
    const at = more.some(isAddress) ? null : numberedAt(address, said.split(' ')[0]);
    if (at === null) return { refused: 'name one by its number, or as https://<host>/<group>/<name>/-/merge_requests/<number>' };
    repository = at.repository;
    positional = [at.number, ...more];
  }
  if (command.without === 'repository' && positional.length > 0) {
    repository = positional.length === 1 ? namedRepository(positional[0], place) : null;
    if (repository === null) return { refused: `${positional.join(' ')} is not a repository` };
  }
  if (repository === null) return { refused: NO_REPOSITORY };
  const elsewhere = hostRefusal(repository.host, place);
  if (elsewhere !== null) return { refused: elsewhere };
  const notOwn = command.writes ? ownRefusal(repository, place, GLAB) : null;
  if (notOwn !== null) return { refused: notOwn };

  const ofBranch = branchWords(found, place.branch);
  if ('refused' in ofBranch) return ofBranch;
  // `glab` takes a number for one, and any other name for a branch, somebody's fork's too.
  // A worker's merge got past `mergeRefusal` only with the branch it was started on, which it may have left since.
  const isOwnMerge = said === 'mr merge' && typeof place.mayMerge === 'object';
  const isOwnBranch = command.writes && command.without === 'branch' && (isBranchMissing || isOwnMerge || (positional[0] === place.branch && !/^\d+$/.test(place.branch)));
  const [first, ...after] = positional;
  const about: GlabRun['words'] = isOwnBranch ? [{ ownBranch: first, state: said === 'mr reopen' ? 'closed' : 'opened' }, ...after] : positional;
  // With an address, as `host/group/name` would be a group called host.
  const address = `https://${nameOf(repository)}`;
  const { flags, hidesFields } = hideInFlags(read.flags);
  const isJson = flags.some(({ name, value }) => name.startsWith('output') && value === 'json');
  return {
    repository, hidesFields: isJson && hidesFields,
    words: [
      ...said.split(' '),
      ...flags.filter(({ name }) => name !== 'repo').map((flag) => wordOf(command, flag)),
      ...ofBranch,
      // Left to itself, `glab` works it out from the remotes where it stands, and can fall over there.
      ...(said === 'mr create' ? [`--head=${pathOf(place.pushedTo ?? repository)}`] : []),
      ...(command.without === 'repository' ? ['--', address] : [`--repo=${address}`, ...(about.length === 0 ? [] : ['--', ...about])]),
    ],
  };
}

// What an agent may change through `glab api`, below the project. Not on it: whatever gives somebody access, a
// merge, and a new merge request, whose target can be another project.
const MAY_CHANGE: { methods: string[]; path: RegExp }[] = [
  { methods: ['PUT'], path: /^(merge_requests|issues)\/\d+$/ },
  { methods: ['POST'], path: /^issues$/ },
  { methods: ['POST', 'PUT', 'DELETE'], path: /^(merge_requests|issues)\/\d+\/(notes|discussions)(\/.+)?$/ },
  { methods: ['POST'], path: /^(jobs\/\d+\/(retry|cancel|play)|pipelines\/\d+\/(retry|cancel))$/ },
];
// GitLab reads a body of another type in another way than the one looked at here.
const HEADERS = /^(accept\s*:\s*application\/json\s*$|content-type\s*:\s*application\/json\s*(;|$))/i;
// GitLab reads `variables.json` as `variables`, and a schedule shows its own.
const SECRET_PART = /^(variables|triggers|secure_files|pipeline_schedules)\b/i;
// Text files, where a secret has no name of its own: the state of what Terraform made, and the token that Conan
// signs in with.
const SECRET_ANSWER = /^projects\/[^/]+\/terraform\/state\b|\/conan\/v\d+\/users\/authenticate\b/i;
// GitLab redirects it to whatever address the release has for the file, and `glab` goes there with the sign-in. The
// permalink to the latest release leads there by itself: up to GitLab 18.3 its tag stands in the redirect unescaped,
// and a tag can be called `r%65l/downloads/x`.
const RELEASE_FILE = /^projects\/[^/]+\/releases\/([^/]+\/downloads\b|permalink[ /])/i;
const LEADS_AWAY = 'can lead to any address, and `glab` goes there with the sign-in. Read the release at projects/:fullpath/releases/<tag>, or the latest one at projects/:fullpath/releases?per_page=1: it has the address of each file';
// Beside those whose name says it (secret-fields.ts): what holds a secret as its `value`, and the type of one, which
// `node(id:)` answers without the field that has it.
const SECRET_FIELD = /^(variables|(ci|inheritedCi|manual|workspace)Variables|pipelineTriggers|\w+Variable|\w*AuditEvent\w*(Destination|Header)s?)$/i;
// Files, logs and archives, which come as they are: a file can have `"token": "x"` in it.
const AS_IT_IS = /^(projects\/[^/?#]+\/(repository|jobs\/\d+\/(trace|artifacts)|jobs\/artifacts|packages|merge_requests\/\d+\/raw_diffs|uploads|snippets\/\d+\/(raw|files))|snippets\/\d+\/(raw|files))(\/|\?|$)/;

// The project's own values for what `glab` would take from the git folder it stands in.
function filled(text: string, base: Repository, branch: string | null, write: (value: string) => string): string {
  return text.replace(/:(fullpath|branch)\b/g, (whole, name: string) => {
    const value = name === 'branch' ? branch : pathOf(base);
    return value === null ? whole : write(value);
  });
}

// GitLab can be asked for an answer that is no JSON, and secrets are hidden only in JSON. It reads ` format` and
// `[format]` as `format`, and some versions take `;` for `&`, so the name is refused whatever its value.
const OTHER_FORMAT = /\.(txt|xml)\/?(\?|#|$)|[?&;][\s+[\]]*format\b/i;
const FORMAT_FIELD = /^[\s[\]]*format\b/i;

function apiRun(read: Read, files: Readonly<Record<string, string>>, place: GlabPlace): ForgeRun | Refused {
  const { base } = place;
  const [address, ...more] = read.positional;
  if (address === undefined || more.length > 0) return { refused: 'glab api takes one path' };
  if (base === null) return { refused: NO_REPOSITORY };
  const host = valuesOf(read, 'hostname').at(-1)?.toLowerCase() ?? base.host;
  const elsewhere = hostRefusal(host, place);
  if (elsewhere !== null) return { refused: elsewhere };
  const header = valuesOf(read, 'header').find((one) => !HEADERS.test(one));
  if (header !== undefined) return { refused: `the header ${header.split(':')[0]} is not one the app sends for agents, but for an Accept or Content-Type of application/json` };
  // The API takes a project's path for its id.
  const path = filled(address.replace(/^\//, '').replace(/^projects\/:id\b/, 'projects/:fullpath'), base, place.branch, encodeURIComponent);
  if (path.includes('://') || path.startsWith('/')) return { refused: 'glab api takes a path such as projects/:fullpath/merge_requests, not an address' };
  // `../graphql` would be a plain path here, and GraphQL behind a proxy that follows it.
  if (partsOf(path)?.some((part) => /^\.{0,2}$/.test(part))) return { refused: `${path} has a part that is empty, . or .., so the app cannot tell where it leads` };
  const flags = read.flags.filter(({ name }) => name !== 'hostname')
    .map(({ name, value }) => ({ name, value: name === 'field' && value !== null && !/^[^=]*=@/.test(value) ? filled(value, base, place.branch, (one) => one) : value }));
  const asked: Read = { flags, positional: [path] };
  const method = methodOf(asked);
  const refusal = path === 'graphql' ? queryRefusal(asked, files)
    : method === 'GET' || method === 'HEAD' ? readRefusal(path) : changeRefusal(path, method, host, place) ?? bodyRefusal(asked, files) ?? textRefusal({ read: asked, command: API }, files);
  if (refusal !== null) return { refused: refusal };
  const isAsItIs = path === 'graphql' || AS_IT_IS.test(path);
  const isOtherFormat = OTHER_FORMAT.test(decoded(path) ?? '?format') || flags.some(({ name, value }) => name.endsWith('field') && FORMAT_FIELD.test(value ?? ''));
  if (!isAsItIs && isOtherFormat) return { refused: 'the app reads this for agents only as JSON, without `format` or an ending such as .txt' };
  // An older `glab` does not say what a body is, and GitLab then reads it as a form.
  const isTypeMissing = valuesOf(asked, 'input').length > 0 && !valuesOf(asked, 'header').some((one) => /^content-type/i.test(one));
  const { flags: hiding, hidesFields } = isAsItIs ? { flags, hidesFields: false } : hideInFlags(flags);
  return { repository: { ...base, host }, hidesFields, words: ['api', ...hiding.map((flag) => wordOf(API, flag)), ...(isTypeMissing ? ['--header=Content-Type: application/json'] : []), '--', path] };
}

function decoded(text: string): string | null {
  try {
    return decodeURIComponent(text);
  } catch {
    return null;
  }
}

function bodyRefusal(read: Read, files: Readonly<Record<string, string>>): string | null {
  return valuesOf(read, 'input').every((file) => isRecord(parsedJson(files[file] ?? ''))) ? null : '--input has to be JSON, an object';
}

const partsOf = (path: string): string[] | undefined => decoded(path.replace(/\?.*$/s, ''))?.split('/');

function readRefusal(path: string): string | null {
  const parts = partsOf(path);
  // Below it are names of files and branches, such as `variables.tf`. Looked for before decoding, as a project can
  // be called `repository` itself.
  const isInRepository = /^projects\/[^/?#]+\/repository\//.test(path);
  // A slash in a part is no end of it: a project can be called `terraform/state`.
  const plain = decoded(path.replace(/[?#].*$/s, '').replace(/%2f/gi, ' ')) ?? '';
  if (RELEASE_FILE.test(plain)) return `${path} ${LEADS_AWAY}`;
  return parts === undefined || (!isInRepository && (SECRET_ANSWER.test(plain) || parts.some((part) => SECRET_PART.test(part)))) ? `${path} ${SHOWS_SECRETS}` : null;
}

function changeRefusal(path: string, method: string, host: string, place: GlabPlace): string | null {
  if (!place.mayWrite) return PUSHING_OFF;
  const [, project = '', rest = ''] = /^projects\/([\w.%-]+)\/([\w./-]+)$/.exec(path) ?? [];
  if (!MAY_CHANGE.some((one) => one.methods.includes(method) && one.path.test(rest))) {
    return `the app does not send ${method} ${path} for agents. It changes merge requests, issues, their notes and discussions, and runs jobs and pipelines again, below projects/:fullpath/. For the rest there are commands such as \`glab mr create\``;
  }
  if (/^\d+$/.test(project)) return `the app cannot tell whose project ${project} is. Write projects/:fullpath/${rest}`;
  const parts = decoded(project)?.split('/') ?? [];
  const name = parts.pop() ?? '';
  return ownRefusal({ host, owner: parts.join('/'), name }, place, GLAB);
}

function queryRefusal(read: Read, files: Readonly<Record<string, string>>): string | null {
  // GitLab takes more queries beside the one looked at, under names such as `_json`.
  if (valuesOf(read, 'input').length > 0) return 'glab api graphql takes its query as -f query=\'...\', and each variable as -f name=value';
  const odd = [...valuesOf(read, 'field'), ...valuesOf(read, 'raw-field')].find((one) => !/^[a-z]\w*=/i.test(one));
  if (odd !== undefined) return `${odd.split('=')[0]} is no name of a variable`;
  const queries = queriesOf(read, files);
  if (queries === null) return 'glab api graphql needs its query as -f query=\'...\'';
  // Its commands and the paths of `glab api` do all of it, and say whose project it is.
  return queries.flatMap((query) => [graphqlRefusal(query, true, new Set()), secretFieldRefusal(query, SECRET_FIELD)]).find((refusal) => refusal !== null) ?? null;
}

// The files the words name, for the helper to read where the agent is, and `-` for a text on its input.
export function glabFiles(words: readonly string[]): string[] {
  const found = readCommand(GLAB, words);
  if ('refused' in found) return [];
  return [...filesOf(found), ...(takesInput(found) ? ['-'] : [])];
}
