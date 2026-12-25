// What a `git` command line of an agent asks for, as far as the helper has to know (helper-git.ts). Git itself
// still gets every word as it was typed, but for the ones that ask for an upstream.

export type GitWords = { before: string[]; verb: string; words: string[] };

// Of git itself, before the command.
export const BEFORE_WITH_VALUE = ['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--config-env', '--attr-source'];

// The commands that reach a remote, and the ones that can write the working folder's files (wishOf).
export const PUSH = 'push';
export const REACHES_REMOTE = [PUSH, 'fetch', 'pull', 'ls-remote', 'remote'];
export const WRITES_FILES = ['merge', 'pull', 'rebase', 'reset', 'switch', 'checkout', 'cherry-pick', 'revert'];

export function gitWords(all: readonly string[]): GitWords {
  let at = 0;
  while (at < all.length && all[at].startsWith('-')) at += BEFORE_WITH_VALUE.includes(all[at]) ? 2 : 1;
  return { before: all.slice(0, at), verb: all[at] ?? '', words: all.slice(at + 1) };
}

// The words that are no options, and whether `--` was among them. `withValue` take the word after them.
export function plainWords(words: readonly string[], withValue: readonly string[]): { plain: string[]; options: string[]; hasEnd: boolean } {
  const [plain, options]: [string[], string[]] = [[], []];
  for (let at = 0; at < words.length; at += 1) {
    const word = words[at];
    if (word === '--') return { plain: [...plain, ...words.slice(at + 1)], options, hasEnd: true };
    if (!word.startsWith('-') || word === '-') plain.push(word);
    else {
      options.push(word);
      if (withValue.includes(word)) options.push(words[at += 1] ?? '');
    }
  }
  return { plain, options, hasEnd: false };
}

const PUSH_WITH_VALUE = ['-o', '--push-option', '--repo', '--receive-pack', '--exec'];

// A push with `-u` taken out: git would try to write the closed config, fail, and say it had not.
export type PushWords = { words: string[]; wantsUpstream: boolean; isDryRun: boolean; isQuiet: boolean; remote: string | null; refspecs: string[]; isMany: boolean };
export function pushWords(words: readonly string[]): PushWords {
  let wantsUpstream = false;
  const end = words.includes('--') ? words.indexOf('--') : words.length;
  const kept = words.flatMap((word, at) => {
    if (at >= end || PUSH_WITH_VALUE.includes(words[at - 1])) return [word];
    if (word === '--set-upstream') {
      wantsUpstream = true;
      return [];
    }
    // `-qu` is two options in one word. After an `o` the rest is its value.
    const [, letters, value] = /^-([a-zA-Z0-9]*?)(o.*)?$/s.exec(word) ?? [];
    if (letters === undefined || letters === '') return [word];
    wantsUpstream ||= letters.includes('u');
    const left = letters.replaceAll('u', '');
    return [...(left === '' ? [] : [`-${left}`]), ...(value === undefined ? [] : [`-${value}`])];
  });
  const { plain: [remote, ...refspecs], options } = plainWords(kept, PUSH_WITH_VALUE);
  const has = (letter: string, name: string): boolean => options.some((option) => option === name || new RegExp(`^-[a-np-zA-Z0-9]*${letter}`).test(option));
  const repository = options.findLast((option, at) => option.startsWith('--repo=') || options[at - 1] === '--repo')?.replace(/^--repo=/, '');
  return {
    words: kept, wantsUpstream, isDryRun: has('n', '--dry-run'), isQuiet: has('q', '--quiet'), remote: remote ?? repository ?? null, refspecs,
    isMany: options.some((option) => ['--all', '--branches', '--mirror', '--tags', '--delete', '-d'].includes(option)),
  };
}

// The local branch a refspec pushes and its name on the remote, or null for one that makes no branch follow
// another: a tag, a commit, a deletion.
export function pushedBranch(refspec: string, current: string | null, isBranch: (name: string) => boolean): { branch: string; onRemote: string } | null {
  const [from, to] = refspec.replace(/^\+/, '').split(':');
  const branch = from === 'HEAD' || from === '@' ? current : from.replace(/^refs\/heads\//, '');
  if (branch === null || branch === '' || !isBranch(branch)) return null;
  const onRemote = (to ?? branch).replace(/^refs\/heads\//, '');
  return onRemote === '' || onRemote.startsWith('refs/') ? null : { branch, onRemote };
}

// A command that writes the working folder's files, by where they come from. Null for one that writes none,
// or goes on with one under way: git does that by itself. `other` is an option the app does not know, which
// matters only when the command does change a closed file.
export type Wish = { other?: string } & (
  | { verb: 'merge'; commits: string[]; fastForward: 'only' | 'never' | null }
  // `from`: the remote and branches named.
  | { verb: 'pull'; from: string[]; isRebase: boolean | null; fastForward: 'only' | 'never' | null }
  | { verb: 'rebase'; commits: string[] }
  | { verb: 'reset'; commits: string[] }
  | { verb: 'switch'; to: string | null; create: string | null; isDetached: boolean; isCheckout: boolean }
  | { verb: 'cherry-pick' | 'revert'; commits: string[] }
);

const GOES_ON = ['--abort', '--continue', '--quit', '--skip', '--edit-todo', '--show-current-patch'];
const QUIET = ['-q', '--quiet', '-v', '--verbose', '--progress', '--no-progress', '--no-edit', '--stat', '--no-stat', '-n', '--no-verify', '--verify'];
// Of the fetch in a pull, which is over by then.
const FETCH = /^(-(4|6|a|p|t|f|k|j)|--(all|append|atomic|depth|deepen|shallow-\w+|unshallow|update-shallow|tags|no-tags|prune|no-prune|jobs|force|keep|ipv4|ipv6|refmap|server-option|recurse-submodules|no-recurse-submodules|set-upstream|show-forced-updates|no-show-forced-updates))(=.*)?$/;

function fastForwardOf(options: string[]): 'only' | 'never' | null {
  const last = options.findLast((option) => ['--ff', '--ff-only', '--no-ff'].includes(option));
  return last === '--ff-only' ? 'only' : last === '--no-ff' ? 'never' : null;
}

const unknownIn = (options: string[], known: readonly string[]): { other?: string } => {
  const other = options.find((option) => !known.includes(option) && !QUIET.includes(option));
  return other === undefined ? {} : { other };
};

export function wishOf(verb: string, words: readonly string[]): Wish | null {
  if (words.some((word) => GOES_ON.includes(word))) return null;
  switch (verb) {
    case 'merge': {
      const { plain, options } = plainWords(words, ['-m', '-F', '--file', '-s', '--strategy', '-X', '--strategy-option', '--into-name', '--cleanup']);
      return { verb, commits: plain, fastForward: fastForwardOf(options), ...unknownIn(options, ['--ff', '--ff-only', '--no-ff']) };
    }
    case 'pull': {
      const { plain, options } = plainWords(words, ['-s', '--strategy', '-X', '--strategy-option', '--depth', '--deepen', '-j', '--jobs', '-o', '--server-option', '--refmap']);
      const last = options.findLast((option) => /^(-r|--rebase(=.*)?|--no-rebase)$/.test(option));
      const isRebase = last === undefined ? null : !['--no-rebase', '--rebase=false'].includes(last);
      return { verb, from: plain, isRebase, fastForward: fastForwardOf(options), ...unknownIn(options.filter((option) => !FETCH.test(option) && !/^\d+$/.test(option)), ['--ff', '--ff-only', '--no-ff', '-r', '--rebase', '--rebase=true', '--rebase=false', '--no-rebase']) };
    }
    case 'rebase': {
      const { plain, options } = plainWords(words, ['--onto', '-s', '--strategy', '-X', '--strategy-option', '-x', '--exec', '-C', '--whitespace']);
      // With a branch as its second word it goes there first.
      return { verb, commits: plain.slice(0, 1), ...(plain.length > 1 ? { other: plain[1] } : unknownIn(options, [])) };
    }
    case 'reset': {
      const { plain, options, hasEnd } = plainWords(words, ['--pathspec-from-file']);
      return options.includes('--hard') && !hasEnd ? { verb, commits: plain.length === 0 ? ['HEAD'] : plain, ...unknownIn(options, ['--hard']) } : null;
    }
    case 'switch':
    case 'checkout': {
      const make = verb === 'switch' ? /^-q?[cC]$|^--(force-)?create$/ : /^-q?[bB]$/;
      const at = words.findIndex((word) => make.test(word));
      const create = at === -1 ? null : words[at + 1] ?? null;
      const { plain, options, hasEnd } = plainWords(at === -1 ? words : words.toSpliced(at, 2), ['--orphan', '--conflict']);
      // Files taken from a commit, and no other branch.
      if (hasEnd || plain.length > 1) return null;
      const isForced = at !== -1 && /[CB]$|force/.test(words[at]);
      return {
        verb: 'switch', to: plain[0] ?? null, create, isDetached: options.some((option) => option === '--detach' || option === '-d'), isCheckout: verb === 'checkout',
        ...(isForced ? { other: words[at] } : unknownIn(options, ['--detach', '-d', '--track', '-t', '--no-track', '--guess'])),
      };
    }
    case 'cherry-pick':
    case 'revert': {
      const { plain, options } = plainWords(words, ['-m', '--mainline', '-X', '--strategy', '--strategy-option', '--cleanup']);
      return { verb, commits: plain, ...unknownIn(options, []) };
    }
    default: return null;
  }
}
