import { readFileSync } from 'node:fs';
import { realPlace } from '../app/real-path';
import { addressKind } from './address';
import { callApp, codeOf, write } from './call-app';
import { PUSHING_OFF, REMOTE_HELPER, type DoorFacts, type Update } from './door-protocol';
import { gitWords, plainWords, pushedBranch, pushWords, wishOf, type Wish } from './git-words';
import { realGit, type RealGit } from './real-git';

// `git` as the agent finds it. The real one runs beside it, in the sandbox, and does the work: the app is asked
// for the connection to a remote, for the upstream after `push -u`, and for a command that changes a file
// closed to the agent.

const PUSH = 'push';
const REACHES_REMOTE = [PUSH, 'fetch', 'pull', 'ls-remote', 'remote'];

// The settings that send git's connections through the app, for each remote that needs a sign-in.
function throughApp(git: RealGit, verb: string): string[] {
  if (!REACHES_REMOTE.includes(verb)) return [];
  const way = verb === PUSH ? PUSH : 'fetch';
  const remotes = (git.tryAnswer('remote', '-v') ?? '').split('\n').flatMap((line) => {
    const [, name, address, of] = /^(.+?)\t(.*) \((fetch|push)\)/.exec(line) ?? [];
    return of === way && addressKind(address) !== null ? [name] : [];
  });
  return [...new Set(remotes)].flatMap((name) => ['-c', `remote.${name}.vcs=${REMOTE_HELPER}`]);
}

const currentBranch = (git: RealGit): string | null => git.tryAnswer('symbolic-ref', '--short', '-q', 'HEAD')?.trim() ?? null;
const setting = (git: RealGit, name: string): string | null => git.tryAnswer('config', '--get', name)?.trim() ?? null;
const complain = (text: string): Promise<number> => codeOf({ refused: text }, 'git');

async function push(door: string, git: RealGit, facts: DoorFacts, words: string[]): Promise<number> {
  if (!facts.pushing) return complain(PUSHING_OFF);
  const asked = pushWords(words);
  const remotes = (git.tryAnswer('remote') ?? '').split('\n').filter(Boolean);
  if (asked.remote !== null && !remotes.includes(asked.remote) && addressKind(asked.remote) !== null) {
    return complain(`${asked.remote} is an address, and an agent pushes to a remote of its project by name${remotes.length === 0 ? ', of which there is none' : `: ${remotes.join(', ')}`}`);
  }
  const code = await git.run([...throughApp(git, PUSH), PUSH, ...(facts.isGitOpen ? words : asked.words)]);
  if (code !== 0 || !asked.wantsUpstream || asked.isDryRun || facts.isGitOpen) return code;
  const current = currentBranch(git);
  const isBranch = (name: string): boolean => git.tryAnswer('show-ref', '--verify', '--quiet', `refs/heads/${name}`) !== null;
  const refspecs = asked.refspecs.length > 0 ? asked.refspecs : asked.isMany ? [] : ['HEAD'];
  const branches = refspecs.flatMap((refspec) => pushedBranch(refspec, current, isBranch) ?? []);
  if (branches.length === 0) await complain('it is pushed, and no branch was set to follow it: name the branches after the remote');
  const remote = asked.remote ?? (current === null ? null : setting(git, `branch.${current}.remote`)) ?? (remotes.length === 1 ? remotes[0] : 'origin');
  for (const { branch, onRemote } of branches) {
    const reply = await (await callApp(door, { type: 'upstream', branch, remote, onRemote })).reply;
    // The push itself is done.
    if ('refused' in reply) await codeOf(reply, 'git');
    else if (!asked.isQuiet) await write(process.stdout, `branch '${branch}' set up to track '${remote}/${onRemote}'.\n`);
  }
  return 0;
}

// The commit a word names, or null. A word that is a file's name is none.
const commitOf = (git: RealGit, word: string): string | null => git.tryAnswer('rev-parse', '--verify', '--quiet', '--end-of-options', `${word}^{commit}`)?.trim() ?? null;

const into = (git: RealGit): string => {
  const branch = currentBranch(git);
  return branch === null || branch === 'main' || branch === 'master' ? '' : ` into ${branch}`;
};

function mergeMessage(git: RealGit, word: string): string {
  const kind = git.tryAnswer('show-ref', '--verify', '--quiet', `refs/heads/${word}`) !== null ? 'branch'
    : git.tryAnswer('show-ref', '--verify', '--quiet', `refs/remotes/${word}`) !== null ? 'remote-tracking branch' : 'commit';
  return `Merge ${kind} '${word}'${into(git)}`;
}

function switchOf(git: RealGit, { to, create, isDetached, isCheckout }: Extract<Wish, { verb: 'switch' }>): Update | null {
  if (create !== null) {
    const commit = commitOf(git, to ?? 'HEAD');
    return commit === null ? null : { verb: 'switch', commit, branch: create, isNew: true };
  }
  if (to === null) return null;
  const name = to === '-' ? git.tryAnswer('rev-parse', '--abbrev-ref', '@{-1}')?.trim() ?? to : to;
  const ofBranch = isDetached ? null : commitOf(git, `refs/heads/${name}`);
  if (ofBranch !== null) return { verb: 'switch', commit: ofBranch, branch: name, isNew: false };
  const commit = commitOf(git, name);
  if (commit !== null) return isDetached || isCheckout ? { verb: 'switch', commit, branch: null, isNew: false } : null;
  // A branch that is only on a remote is made here, as git does.
  const found = (git.tryAnswer('for-each-ref', '--format=%(objectname)', `refs/remotes/*/${name}`) ?? '').split('\n').filter(Boolean);
  return found.length === 1 ? { verb: 'switch', commit: found[0], branch: name, isNew: true } : null;
}

// What a pull brings: it is fetched first, as the pull would. Undefined when git's own pull is the one to
// answer: there is nothing to take in, or more than one branch, or it has to be told how.
async function pullOf(git: RealGit, words: string[], wish: Extract<Wish, { verb: 'pull' }>): Promise<Update | null | { code: number }> {
  const { plain } = plainWords(words, ['-s', '--strategy', '-X', '--strategy-option', '--depth', '--deepen', '-j', '--jobs', '-o', '--server-option', '--refmap']);
  const code = await git.run([...throughApp(git, 'pull'), 'fetch', '-q', ...plain]);
  if (code !== 0) return { code };
  const file = git.answer('rev-parse', '--path-format=absolute', '--git-path', 'FETCH_HEAD');
  const lines = readFileSync(file, 'utf8').split('\n').filter((line) => line !== '' && !line.includes('\tnot-for-merge\t'));
  if (lines.length !== 1) return null;
  const [commit, , from] = lines[0].split('\t');
  const branch = currentBranch(git);
  const configured = (branch === null ? null : setting(git, `branch.${branch}.rebase`)) ?? setting(git, 'pull.rebase');
  const isRebase = wish.isRebase ?? (configured === null ? null : configured !== 'false');
  const ff = setting(git, 'pull.ff');
  const fastForward = wish.fastForward ?? (ff === 'only' ? 'only' : ff === 'false' ? 'never' : null);
  if (isRebase) return { verb: 'rebase', commit };
  const isBehind = git.tryAnswer('merge-base', '--is-ancestor', 'HEAD', commit) !== null;
  if (!isBehind && isRebase === null && fastForward === null && ff === null) return null;
  return { verb: 'merge', commit, message: `Merge ${from}${into(git)}`, fastForward };
}

const picked = (git: RealGit, words: string[], isRevert: boolean): string[] | null => {
  const commits = words.flatMap((word) => {
    if (!word.includes('..')) return [commitOf(git, word)];
    return (git.tryAnswer('rev-list', ...(isRevert ? [] : ['--reverse']), word) ?? '').split('\n').filter(Boolean);
  });
  return commits.length === 0 || commits.includes(null) ? null : commits as string[];
};

async function updateOf(git: RealGit, words: string[], wish: Wish): Promise<Update | null | { code: number }> {
  switch (wish.verb) {
    case 'pull': return pullOf(git, words, wish);
    case 'switch': return switchOf(git, wish);
    case 'cherry-pick':
    case 'revert': {
      const commits = picked(git, wish.commits, wish.verb === 'revert');
      return commits === null ? null : { verb: wish.verb, commits };
    }
    default: {
      const [word = '@{upstream}', ...more] = wish.commits;
      const commit = commitOf(git, word);
      if (commit === null || more.length > 0) return null;
      if (wish.verb !== 'merge') return { verb: wish.verb, commit };
      return { verb: 'merge', commit, message: mergeMessage(git, word), fastForward: wish.fastForward };
    }
  }
}

// Whether the command writes a closed file, asked of the agent's own git: the app looks again by itself.
function writesClosed(git: RealGit, update: Update, closed: string[]): boolean {
  const differ = (...commits: string[]): boolean => (git.tryAnswer('diff', '--name-only', '--no-renames', '--no-ext-diff', '--ignore-submodules=dirty', ...commits, '--', ...closed.map((name) => `:(top)${name}`)) ?? '') !== '';
  switch (update.verb) {
    case 'reset': return differ(update.commit);
    case 'switch': return differ('HEAD', update.commit);
    case 'merge':
    case 'rebase': {
      const base = git.tryAnswer('merge-base', 'HEAD', update.commit)?.trim();
      if (base === undefined) return false;
      return differ(base, update.commit) || (update.verb === 'rebase' && base !== update.commit && differ(base, 'HEAD'));
    }
    default: return update.commits.some((commit) => differ(`${commit}^`, commit));
  }
}

export async function runGit(door: string, facts: DoorFacts, all: string[]): Promise<number> {
  const { before, verb, words } = gitWords(all);
  const git = realGit(facts.git, before);
  const found = git.tryAnswer('rev-parse', '--path-format=absolute', '--git-common-dir');
  // Another repository the agent works with: a submodule, one of its tests.
  if (found === null || realPlace(found.trimEnd()) !== facts.gitFolder) return git.run([verb, ...words]);
  if (verb === PUSH) return push(door, git, facts, words);
  const byItself = (): Promise<number> => git.run([...throughApp(git, verb), verb, ...words]);
  const wish = facts.closed.length === 0 ? null : wishOf(verb, words);
  if (wish === null) return byItself();
  const update = await updateOf(git, words, wish);
  if (update !== null && 'code' in update) return update.code;
  if (update === null || !writesClosed(git, update, facts.closed)) return byItself();
  if (wish.other !== undefined) return complain(`this changes files closed to agents, so the app runs it once the person agrees, and the app does not know ${wish.other}. Run it without that`);
  const call = await callApp(door, { type: 'update', update });
  const code = await codeOf(await call.reply, 'git');
  if (code === 0) await write(process.stdout, git.tryAnswer('log', '-1', '--format=HEAD is now at %h %s') ?? '');
  return code;
}
