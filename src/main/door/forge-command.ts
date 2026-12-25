import { isRecord } from '../../shared/app/is-record';
import { parsedJson } from '../app/parsed-json';
import type { Repository } from './address';

// What the lists of `gh` and `glab` commands share (gh-command.ts, glab-command.ts): how a command's words are
// read, and who may merge. Both run outside the sandbox with the person's sign-in, so only what a list knows
// gets through: a flag nobody listed could read one of the person's files (`--body-file ~/.ssh/id_ed25519`),
// start a program (`--web`, `--editor`) or show the sign-in.

export type Command = {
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
  // It has its repository in the path, and `--field=key=@file` is the file's text.
  isApi?: true;
  // The flag that names the branch, added with the agent's own unless one of `unless` says it another way.
  branchFlag?: { name: string; unless: string[] };
  // How many words it takes after the pull request.
  after?: number;
  // Takes its text from its input when no `--message` has it.
  readsInput?: true;
};

export type Forge = {
  name: 'GitHub' | 'GitLab';
  // What it calls a pull request.
  request: 'pull request' | 'merge request';
  // The variable that names the host a token is for.
  hostVariable: 'GH_HOST' | 'GITLAB_HOST';
  // What the app does only on that host, for a person with such a token. Ends before "the host".
  onlyOn: string;
  commands: Record<string, Command>;
  // Why not, for what an agent is likely to try: commands, or all of one noun, and flags.
  refused: Record<string, string>;
  refusedFlags: Record<string, string>;
};

export const OPENS_PROGRAM = 'opens a program on the person\'s screen';
export const REFUSED_BY_BOTH: Forge['refused'] = { alias: 'can run a program', 'repo clone': 'runs git. Use `git clone`' };

export type ForgePlace = {
  // Where a command works when it does not say.
  base: Repository | null;
  // The repositories the project's remotes lead to, without those in `leftOut`.
  own: Repository[];
  // Those the person's token would go to while it is for another host.
  leftOut: Repository[];
  // How the program names the pull request of the branch the agent is on.
  branch: string | null;
  mayWrite: boolean;
  mayMerge: MayMerge;
};
// `ownBranch`: only the pull request of the branch the worker was started on.
export type MayMerge = 'any' | 'none' | { ownBranch: string | null };

// `startBranch` is asked before the agent runs: the branch it is on later is only its word.
export async function mayMergeFor(role: 'worker' | 'main' | 'manager', isOpen: boolean, startBranch: () => Promise<string | null>): Promise<MayMerge> {
  if (role !== 'worker') return 'any';
  return isOpen ? { ownBranch: await startBranch() } : 'none';
}

const MERGING_OFF = 'merging is switched off for workers, by the sandbox switch workerMerging in the person\'s settings.json. The project\'s main merges';
export function mergeRefusal({ request }: Forge, positional: readonly string[], repository: Repository | null, { mayMerge, base }: ForgePlace): string | null {
  if (mayMerge === 'any') return null;
  if (mayMerge === 'none') return MERGING_OFF;
  const { ownBranch } = mayMerge;
  if (ownBranch === null) return `a worker merges only the ${request} of the branch it was started on, and this one was started on none`;
  // Such a name is taken for the number of a pull request, whoever made it.
  if (/^#?[+-]?\d+$/.test(ownBranch)) return `the branch ${ownBranch} reads as a number, so the project's main has to merge it`;
  // The same name in another repository is another's branch.
  const isOwn = positional.length === 1 && positional[0] === ownBranch && base !== null && repository !== null && isSame(repository, base);
  return isOwn ? null : `a worker merges only the ${request} of the branch it was started on, ${ownBranch}. Be on that branch, and name no number, address or repository`;
}

// The words for the program, the repository it works in, and which words name a file by the path the agent gave:
// each is `<before><path>`, and gets the path of a copy outside. `hidesFields`: what it prints is a forge's answer as it
// came, and the app hides the secrets in it (secret-fields.ts).
export type ForgeRun = { words: (string | { before: string; file: string })[]; repository: Repository | null; hidesFields: boolean };
export type Refused = { refused: string };

export type Flag = { name: string; value: string | null };
export type Read = { flags: Flag[]; positional: string[] };
type Names = { values: Map<string, string>; switches: Map<string, string> };

function namesOf(listed: string | undefined): [string, string][] {
  return (listed ?? '').split(' ').filter(Boolean).flatMap((one) => {
    const [name, letter] = one.split(':');
    return letter === undefined ? [[name, name]] : [[name, name], [letter, name]];
  });
}

// As both programs read them: `--name value`, `--name=value`, `-n value`, `-nvalue`, and switches in one word.
function readWords(words: readonly string[], { values, switches }: Names, refusedFlags: Forge['refusedFlags']): Read | Refused {
  const unknownFlag = (flag: string): Refused => {
    const name = flag.replace(/^-+/, '');
    return { refused: Object.hasOwn(refusedFlags, name) ? `${flag} ${refusedFlags[name]}` : `${flag} is not a flag the app knows for this command` };
  };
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

export type Said = { said: string; command: Command; read: Read };
export function readCommand({ commands, refused, refusedFlags }: Forge, words: readonly string[]): Said | Refused {
  // The longest name first: `mr note create` before `mr note`.
  const known = [3, 2, 1].map((count) => ({ count, said: words.slice(0, count).join(' ') })).find(({ said }) => Object.hasOwn(commands, said) || Object.hasOwn(refused, said));
  if (known === undefined) return { refused: `the app does not run this one for agents. It runs: ${Object.keys(commands).join(', ')}` };
  const { said, count } = known;
  if (!Object.hasOwn(commands, said)) return { refused: `this ${refused[said]}` };
  const command = commands[said];
  const { values, files, switches, isSearch, isApi } = command;
  const read = readWords(words.slice(count), { values: new Map([...namesOf(values), ...namesOf(files), ...(isSearch || isApi ? [] : namesOf('repo:R'))]), switches: new Map(namesOf(switches)) }, refusedFlags);
  return 'refused' in read ? read : { said, command, read };
}

// The file a flag names, and what stands before it in the flag's word.
export function fileOf(command: Command, { name, value }: Flag): { before: string; file: string } | null {
  if (value === null) return null;
  if (namesOf(command.files).some(([, one]) => one === name)) return { before: `--${name}=`, file: value };
  const [, key, file] = (command.isApi && name === 'field' ? /^([^=]*)=@(.*)$/s.exec(value) : null) ?? [];
  return file === undefined ? null : { before: `--field=${key}=@`, file };
}
export const wordOf = (command: Command, flag: Flag): ForgeRun['words'][number] =>
  fileOf(command, flag) ?? (flag.value === null ? `--${flag.name}` : `--${flag.name}=${flag.value}`);
export const filesOf = ({ command, read }: Pick<Said, 'command' | 'read'>): string[] => read.flags.flatMap((flag) => fileOf(command, flag)?.file ?? []);

export const isSame = (one: Repository, other: Repository): boolean =>
  one.host === other.host && one.owner.toLowerCase() === other.owner.toLowerCase() && one.name.toLowerCase() === other.name.toLowerCase();
export const nameOf = ({ host, owner, name }: Repository): string => `${host}/${owner}/${name}`;
export const leftOutRefusal = (host: string, { own }: Pick<ForgePlace, 'own'>, { onlyOn, hostVariable }: Forge): string =>
  `the project has a remote on ${host}, but the person keeps a token in a variable, and with one ${onlyOn} the host in ${hostVariable}, here ${own[0].host}. To work on ${host}, the person has to set ${hostVariable} to it`;
// An agent changes only what a remote of its project leads to.
export function ownRefusal(repository: Repository, place: Pick<ForgePlace, 'own' | 'leftOut'>, forge: Forge): string | null {
  const { own, leftOut } = place;
  if (own.some((one) => isSame(one, repository))) return null;
  if (leftOut.some((one) => isSame(one, repository))) return leftOutRefusal(repository.host, place, forge);
  return `this changes ${nameOf(repository)}, which is no remote of this project. An agent changes only ${own.map(nameOf).join(' and ') || `a remote of its project, and this one has none on ${forge.name}`}`;
}

export const takesInput = ({ command, read }: Pick<Said, 'command' | 'read'>): boolean => command.readsInput === true && valuesOf(read, 'message').length === 0;

// The word that names the branch, where the command needs one and none says it.
export function branchWords({ command: { branchFlag }, read }: Pick<Said, 'command' | 'read'>, branch: string | null): string[] | Refused {
  if (branchFlag === undefined || [branchFlag.name, ...branchFlag.unless].some((name) => read.flags.some((flag) => flag.name === name))) return [];
  return branch === null ? { refused: `the agent is on no branch. Name one with --${branchFlag.name} <branch>` } : [`--${branchFlag.name}=${branch}`];
}

// Without a part that leads somewhere else than it says.
export const isPlainPath = (path: string): boolean => !path.replace(/\?.*$/s, '').split('/').some((part) => /^\.{0,2}$/.test(part));

// An address in a word, which could lead anywhere.
export const isAddress = (word: string): boolean => /:\/|^https?:/i.test(word);

export const valuesOf = ({ flags }: Read, name: string): string[] => flags.flatMap((flag) => (flag.name === name && flag.value !== null ? [flag.value] : []));
// As both programs choose it.
export const methodOf = (read: Read): string =>
  (valuesOf(read, 'method').at(-1) ?? (['raw-field', 'field', 'input'].some((name) => valuesOf(read, name).length > 0) ? 'POST' : 'GET')).toUpperCase();

// The queries a call of GraphQL sends, or null when one cannot be told.
export function queriesOf({ flags }: Read, files: Readonly<Record<string, string>>): string[] | null {
  const queries = flags.flatMap(({ name, value }) => {
    if (value === null) return [];
    if (name === 'input') return [bodyQuery(files[value] ?? '')];
    const text = (name === 'field' || name === 'raw-field') && value.startsWith('query=') ? value.slice('query='.length) : null;
    if (text === null) return [];
    return [name === 'field' && text.startsWith('@') ? files[text.slice(1)] ?? null : text];
  });
  const known = queries.filter((query) => query !== null);
  return known.length === 0 || known.length < queries.length ? null : known;
}

function bodyQuery(text: string): string | null {
  const body = parsedJson(text);
  return isRecord(body) && typeof body.query === 'string' ? body.query : null;
}
