import { repositoryAt, type Repository } from './address';
import { PUSHING_OFF } from './door-protocol';
import { graphqlRefusal } from './graphql';

// Which `gh` commands the app runs for an agent, and the words it runs each with. `gh` runs outside the
// sandbox with the person's sign-in, so only what is known here gets through: a flag nobody listed could read
// one of the person's files (`--body-file ~/.ssh/id_ed25519`), start a program (`--web`, `--editor`) or show
// the sign-in.

type Command = {
  // Changes something on the forge: only in the project's own repositories, and only with pushing on.
  writes?: true;
  // Each `name` or `name:letter`. `values` take a word after them; the word of one in `files` names a file.
  values?: string;
  files?: string;
  switches?: string;
  // What it is about when no word says so.
  without?: 'branch' | 'repository';
  // Its `--repo` narrows a search, and does not say where the command works.
  isSearch?: true;
};

const READING = 'json jq:q template:t';
const SEARCH: Command = {
  isSearch: true, switches: 'draft merged include-prs archived',
  values: `${READING} limit:L repo:R state author assignee label owner sort order match merged-at created updated closed base:B head:H involves mentions commenter reviewed-by review-requested review checks language extension filename milestone app`,
};
const EDIT = 'title:t body:b milestone:m add-label remove-label add-assignee remove-assignee add-project remove-project';

const COMMANDS: Record<string, Command> = {
  'pr create': { writes: true, values: 'title:t body:b base:B head:H label:l reviewer:r assignee:a milestone:m project:p', files: 'body-file:F', switches: 'draft:d no-maintainer-edit dry-run' },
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
const API: Command = { values: `method:X jq:q template:t header:H preview:p cache raw-field:f field:F`, files: 'input', switches: 'paginate slurp silent include:i' };

const SHOWS_SIGN_IN = 'shows or changes the person\'s sign-in, which stays hidden from agents. Commands such as `gh pr create` work without it';
const OPENS_PROGRAM = 'opens a program on the person\'s screen';
// Why not, for what an agent is likely to try.
const REFUSED: Record<string, string> = {
  auth: SHOWS_SIGN_IN, config: SHOWS_SIGN_IN, 'ssh-key': SHOWS_SIGN_IN, 'gpg-key': SHOWS_SIGN_IN, secret: SHOWS_SIGN_IN,
  extension: 'runs a program', alias: 'can run a program', codespace: 'runs a program', browse: OPENS_PROGRAM,
  'pr checkout': 'runs git. Use `git fetch origin pull/<number>/head:<branch>` and `git switch <branch>`',
  'repo clone': 'runs git. Use `git clone`',
};
const REFUSED_FLAGS: Record<string, string> = {
  web: OPENS_PROGRAM, w: OPENS_PROGRAM, editor: OPENS_PROGRAM, e: OPENS_PROGRAM,
  fill: 'reads the commits, which `gh` cannot see where the app runs it. Give --title and --body', f: 'is not known here. Give --title and --body',
  verbose: 'shows how the request is signed in', hostname: 'names another forge than the project\'s',
};

export type GhPlace = {
  // Where a command works when it does not say.
  base: Repository | null;
  // Every repository a remote of the project leads to.
  own: Repository[];
  // How `gh` names the pull request of the branch the agent is on, `owner:branch` from a fork.
  branch: string | null;
  mayWrite: boolean;
  mayMerge: MayMerge;
};
// `ownBranch`: only the pull request of the branch the worker was started on. The local name at first, and as `gh`
// names it from gh-outside.ts on.
export type MayMerge = 'any' | 'none' | { ownBranch: string | null };

// `startBranch` is asked before the agent runs: the branch it is on later is only its word.
export async function mayMergeFor(role: 'worker' | 'main' | 'manager', isOpen: boolean, startBranch: () => Promise<string | null>): Promise<MayMerge> {
  if (role !== 'worker') return 'any';
  return isOpen ? { ownBranch: await startBranch() } : 'none';
}

const MERGING_OFF = 'merging is switched off for workers, by the sandbox switch workerMerging in the person\'s settings.json. The project\'s main merges';
function mergeRefusal(positional: readonly string[], repository: Repository | null, { mayMerge, base }: GhPlace): string | null {
  if (mayMerge === 'any') return null;
  if (mayMerge === 'none') return MERGING_OFF;
  const { ownBranch } = mayMerge;
  if (ownBranch === null) return 'a worker merges only the pull request of the branch it was started on, and this one was started on none';
  // `gh` takes such a name for the number of a pull request, whoever made it.
  if (/^#?[+-]?\d+$/.test(ownBranch)) return `gh takes the branch ${ownBranch} for a number, so the project's main has to merge it`;
  // The same name in another repository is another's branch.
  const isOwn = positional.length === 1 && positional[0] === ownBranch && base !== null && repository !== null && isSame(repository, base);
  return isOwn ? null : `a worker merges only the pull request of the branch it was started on, ${ownBranch}. Be on that branch, and name no number, address or repository`;
}

// The words for `gh`, the repository it takes `{owner}` and `{repo}` from, and which words name a file by the
// path the agent gave: each is `<before><path>`, and gets the path of a copy outside.
export type GhRun = { words: (string | { before: string; file: string })[]; repository: Repository | null };
type Refused = { refused: string };

type Read = { flags: { name: string; value: string | null }[]; positional: string[] };
type Names = { values: Map<string, string>; switches: Map<string, string> };

function namesOf(listed: string | undefined): [string, string][] {
  return (listed ?? '').split(' ').filter(Boolean).flatMap((one) => {
    const [name, letter] = one.split(':');
    return letter === undefined ? [[name, name]] : [[name, name], [letter, name]];
  });
}

function unknownFlag(flag: string): Refused {
  const why = REFUSED_FLAGS[flag.replace(/^-+/, '')];
  return { refused: why === undefined ? `${flag} is not a flag the app knows for this command` : `${flag} ${why}` };
}

// As `gh` reads them: `--name value`, `--name=value`, `-n value`, `-nvalue`, and switches in one word.
function readWords(words: readonly string[], { values, switches }: Names): Read | Refused {
  const read: Read = { flags: [], positional: [] };
  const left = [...words];
  for (let word = left.shift(); word !== undefined; word = left.shift()) {
    if (word === '--') {
      read.positional.push(...left);
      break;
    }
    if (word === '-' || !word.startsWith('-')) {
      read.positional.push(word);
      continue;
    }
    const long = /^--([^=]+)(?:=(.*))?$/s.exec(word);
    if (long !== null) {
      const name = values.get(long[1]);
      // A letter is no long name: `--F`.
      if (name === long[1]) {
        const value = long[2] ?? left.shift();
        if (value === undefined) return { refused: `--${name} needs a value` };
        read.flags.push({ name, value });
      } else if (switches.get(long[1]) === long[1]) read.flags.push({ name: long[1], value: long[2] ?? null });
      else return unknownFlag(`--${long[1]}`);
      continue;
    }
    for (let letters = word.slice(1); letters !== '';) {
      const letter = letters[0];
      const name = values.get(letter);
      letters = letters.slice(1);
      if (name !== undefined && letter !== name) {
        const value = letters === '' ? left.shift() : letters.replace(/^=/, '');
        if (value === undefined) return { refused: `-${letter} needs a value` };
        read.flags.push({ name, value });
        break;
      }
      const known = switches.get(letter);
      if (known === undefined || known === letter) return unknownFlag(`-${letter}`);
      read.flags.push({ name: known, value: null });
    }
  }
  return read;
}

export const isSame = (one: Repository, other: Repository): boolean =>
  one.host === other.host && one.owner.toLowerCase() === other.owner.toLowerCase() && one.name.toLowerCase() === other.name.toLowerCase();
const nameOf = ({ host, owner, name }: Repository): string => `${host}/${owner}/${name}`;

// `owner/name` is on the project's own forge.
function namedRepository(text: string, base: Repository | null): Repository | null {
  const parts = /^(?:([\w.:-]+)\/)?([\w.-]+)\/([\w.-]+)$/.exec(text);
  if (parts === null) return repositoryAt(text);
  return { host: (parts[1] ?? base?.host ?? 'github.com').toLowerCase(), owner: parts[2], name: parts[3] };
}

function numberedAt(address: string): { repository: Repository; number: string } | null {
  const [, host, owner, name, number] = /^https:\/\/([\w.:-]+)\/([\w.-]+)\/([\w.-]+)\/(?:pull|issues)\/(\d+)\/?$/.exec(address) ?? [];
  return host === undefined || [owner, name].some((part) => /^\.+$/.test(part)) ? null : { repository: { host: host.toLowerCase(), owner, name }, number };
}

const NO_REPOSITORY = 'the project has no remote on GitHub. Name a repository with --repo <owner>/<name>';
const notOwn = (repository: Repository, own: Repository[]): string =>
  `this changes ${nameOf(repository)}, which is no remote of this project. An agent changes only ${own.map(nameOf).join(' and ') || 'a remote of its project, and this one has none on GitHub'}`;

// `gh api` takes its repository from the path.
function readFor(command: Command, words: readonly string[]): Read | Refused {
  const { values, files, switches, isSearch } = command;
  return readWords(words, { values: new Map([...namesOf(values), ...namesOf(files), ...(isSearch || command === API ? [] : namesOf('repo:R'))]), switches: new Map(namesOf(switches)) });
}

// The file a flag names, and what stands before it in the flag's word. For `gh api`, `key=@file` is the file's
// text.
function fileOf(command: Command, { name, value }: Read['flags'][number]): { before: string; file: string } | null {
  if (value === null) return null;
  if (namesOf(command.files).some(([, one]) => one === name)) return { before: `--${name}=`, file: value };
  const [, key, file] = (command === API && name === 'field' ? /^([^=]*)=@(.*)$/s.exec(value) : null) ?? [];
  return file === undefined ? null : { before: `--field=${key}=@`, file };
}
const wordOf = (command: Command, flag: Read['flags'][number]): GhRun['words'][number] =>
  fileOf(command, flag) ?? (flag.value === null ? `--${flag.name}` : `--${flag.name}=${flag.value}`);

// `--template` and `--jq` read no file, and `gh` hands a jq program its own variables: gh-outside.ts gives it
// none that the agent does not have.
export function ghRun(words: readonly string[], files: Readonly<Record<string, string>>, place: GhPlace): GhRun | Refused {
  const [noun = '', verb = ''] = words;
  if (noun === 'api') return apiRun(words.slice(1), files, place);
  const said = `${noun} ${verb}`;
  const command = Object.hasOwn(COMMANDS, said) ? COMMANDS[said] : undefined;
  if (command === undefined) {
    const why = REFUSED[said] ?? (Object.hasOwn(REFUSED, noun) ? REFUSED[noun] : undefined);
    return { refused: why === undefined ? `the app does not run this one for agents. It runs: api, ${Object.keys(COMMANDS).join(', ')}` : `this ${why}` };
  }
  const read = readFor(command, words.slice(2));
  if ('refused' in read) return read;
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
    const refusal = said === 'pr merge' ? mergeRefusal(positional, repository, place) : null;
    if (refusal !== null) return { refused: refusal };
    // An address can name a pull request anywhere. `gh` gets only the number and the repository looked at here,
    // since it could read an odd address in another way.
    if (positional.some((word) => /:\/|^https?:/i.test(word))) {
      const at = positional.length === 1 ? numberedAt(positional[0]) : null;
      if (at === null) return { refused: 'name one pull request or issue, by its number or as https://<host>/<owner>/<name>/pull/<number>' };
      repository = at.repository;
      positional = [at.number];
    }
    if (repository === null) return { refused: NO_REPOSITORY };
    if (!place.own.some((one) => isSame(one, repository as Repository))) return { refused: notOwn(repository, place.own) };
  }
  if (command.without === 'repository') {
    if (positional.length === 0 && repository !== null) positional.push(`${repository.owner}/${repository.name}`);
  } else if (!command.isSearch && repository === null) return { refused: NO_REPOSITORY };
  const isHeadMissing = said === 'pr create' && !read.flags.some(({ name }) => name === 'head');
  if (isHeadMissing && place.branch === null) return { refused: 'the agent is on no branch. Name one with --head <branch>' };
  return {
    repository,
    words: [
      noun, verb,
      ...read.flags.filter(({ name }) => command.isSearch || name !== 'repo').map((flag) => wordOf(command, flag)),
      ...(isHeadMissing ? [`--head=${place.branch}`] : []),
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

function apiRun(words: readonly string[], files: Readonly<Record<string, string>>, place: GhPlace): GhRun | Refused {
  const read = readFor(API, words);
  if ('refused' in read) return read;
  const { flags, positional: [address, ...more] } = read;
  if (address === undefined || more.length > 0) return { refused: 'gh api takes one path' };
  const valuesOf = (name: string): string[] => flags.flatMap((flag) => (flag.name === name && flag.value !== null ? [flag.value] : []));
  const header = valuesOf('header').find((one) => !HEADERS.test(one));
  if (header !== undefined) return { refused: `the header ${header.split(':')[0]} is not one the app sends for agents` };
  const { base } = place;
  const path = address.replace(/^\//, '').replaceAll('{owner}', base?.owner ?? '{owner}').replaceAll('{repo}', base?.name ?? '{repo}').replaceAll('{branch}', place.branch?.replace(/^.*:/, '') ?? '{branch}');
  if (path.includes('://') || path.startsWith('/')) return { refused: 'gh api takes a path such as repos/{owner}/{repo}/pulls, not an address' };
  const fields = [...valuesOf('raw-field'), ...valuesOf('field')];
  const method = (valuesOf('method').at(-1) ?? (fields.length > 0 || valuesOf('input').length > 0 ? 'POST' : 'GET')).toUpperCase();
  const refusal = path === 'graphql' ? queryRefusal(flags, files, place) : method === 'GET' || method === 'HEAD' ? null : changeRefusal(path, method, place);
  if (refusal !== null) return { refused: refusal };
  return {
    repository: base,
    words: ['api', ...flags.map((flag) => wordOf(API, flag)), '--', path],
  };
}

function changeRefusal(path: string, method: string, { own, base, mayWrite }: GhPlace): string | null {
  if (!mayWrite) return PUSHING_OFF;
  const [, owner, name, rest = ''] = /^repos\/([\w.-]+)\/([\w.-]+)\/([\w./-]+)$/.exec(path) ?? [];
  const isPlain = !path.split('/').some((part) => part === '.' || part === '..' || part === '');
  if (owner === undefined || !isPlain || !MAY_CHANGE.some((one) => one.test(rest))) {
    return `the app does not send ${method} ${path} for agents. It changes pull requests, issues, their comments and reviews, and runs, below repos/{owner}/{repo}/`;
  }
  const repository = { host: base?.host ?? 'github.com', owner, name };
  return own.some((one) => isSame(one, repository)) ? null : notOwn(repository, own);
}

function queryRefusal(flags: Read['flags'], files: Readonly<Record<string, string>>, { mayWrite }: GhPlace): string | null {
  const queries = flags.flatMap(({ name, value }) => {
    if (value === null) return [];
    if (name === 'input') return [bodyQuery(files[value] ?? '')];
    const text = (name === 'field' || name === 'raw-field') && value.startsWith('query=') ? value.slice('query='.length) : null;
    if (text === null) return [];
    return [name === 'field' && text.startsWith('@') ? files[text.slice(1)] ?? null : text];
  });
  if (queries.length === 0 || queries.includes(null)) return 'gh api graphql needs its query as -f query=\'...\', or as JSON with --input';
  return queries.map((query) => graphqlRefusal(query ?? '', mayWrite)).find((refusal) => refusal !== null) ?? null;
}

function bodyQuery(text: string): string | null {
  try {
    const body = JSON.parse(text) as { query?: unknown };
    return typeof body.query === 'string' ? body.query : null;
  } catch {
    return null;
  }
}

// The files the words name, for the helper to read where the agent is.
export function ghFiles(words: readonly string[]): string[] {
  const isApi = words[0] === 'api';
  const command = isApi ? API : COMMANDS[words.slice(0, 2).join(' ')];
  if (command === undefined) return [];
  const read = readFor(command, words.slice(isApi ? 1 : 2));
  return 'refused' in read ? [] : read.flags.flatMap((flag) => fileOf(command, flag)?.file ?? []);
}
