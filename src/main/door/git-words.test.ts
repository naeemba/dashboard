import { describe, expect, it } from 'vitest';
import { gitWords, pushedBranch, pushWords, wishOf, WRITES_FILES } from './git-words';

const words = (line: string): string[] => line.split(' ').filter(Boolean);

describe('what a git command line asks for', () => {
  it('finds the command after the options of git itself', () => {
    expect(gitWords(words('-C folder -c a=b --no-pager push -u origin'))).toEqual({ before: ['-C', 'folder', '-c', 'a=b', '--no-pager'], verb: 'push', words: ['-u', 'origin'] });
    expect(gitWords([])).toEqual({ before: [], verb: '', words: [] });
  });

  it.each([
    ['-u origin work', 'origin work', { wantsUpstream: true, remote: 'origin', refspecs: ['work'] }],
    ['-qu origin HEAD', '-q origin HEAD', { wantsUpstream: true, isQuiet: true }],
    ['-nuo ci.skip origin', '-n -o ci.skip origin', { wantsUpstream: true, isDryRun: true, remote: 'origin' }],
    ['-ounique origin', '-ounique origin', { wantsUpstream: false, isDryRun: false, remote: 'origin' }],
    ['-o u origin', '-o u origin', { wantsUpstream: false, remote: 'origin' }],
    ['--set-upstream --repo=other', '--repo=other', { wantsUpstream: true, remote: 'other' }],
    ['--force-with-lease origin -- -u', '--force-with-lease origin -- -u', { wantsUpstream: false, refspecs: ['-u'] }],
    ['--tags origin', '--tags origin', { isMany: true }],
    ['', '', { remote: null, refspecs: [] }],
  ])('push %s', (line, kept, more) => expect(pushWords(words(line))).toMatchObject({ words: words(kept), ...more }));

  it('sends every command it knows about files to the helper', () => {
    for (const verb of WRITES_FILES) expect(wishOf(verb, verb === 'reset' ? ['--hard'] : ['one'])).not.toBeNull();
  });

  it.each([
    ['HEAD', { branch: 'work', onRemote: 'work' }], ['+one:two', { branch: 'one', onRemote: 'two' }],
    ['refs/heads/one:refs/heads/two', { branch: 'one', onRemote: 'two' }], ['HEAD:refs/heads/x', { branch: 'work', onRemote: 'x' }],
    [':gone', null], ['a-tag', null], ['one:refs/tags/x', null],
  ])('%s is followed', (refspec, followed) => expect(pushedBranch(refspec, 'work', (name) => ['one', 'work'].includes(name))).toEqual(followed));

  it.each([
    ['merge', 'origin/main --no-ff', { verb: 'merge', commits: ['origin/main'], fastForward: 'never' }],
    ['merge', '--abort', null],
    ['merge', '--squash other', { verb: 'merge', commits: ['other'], fastForward: null, other: '--squash' }],
    ['pull', '--rebase origin main', { verb: 'pull', from: ['origin', 'main'], isRebase: true, fastForward: null }],
    ['pull', '--no-rebase --depth 3 --ff-only', { verb: 'pull', from: [], isRebase: false, fastForward: 'only' }],
    ['pull', '', { verb: 'pull', from: [], isRebase: null, fastForward: null }],
    ['rebase', 'origin/main', { verb: 'rebase', commits: ['origin/main'] }],
    ['rebase', 'main other', { verb: 'rebase', commits: ['main'], other: 'other' }],
    ['rebase', '-i main', { verb: 'rebase', commits: ['main'], other: '-i' }],
    ['reset', '--hard', { verb: 'reset', commits: ['HEAD'] }],
    ['reset', '--soft HEAD^', null],
    ['switch', '-c new origin/main', { verb: 'switch', to: 'origin/main', create: 'new', isDetached: false, isCheckout: false }],
    ['checkout', '-B new', { verb: 'switch', to: null, create: 'new', isDetached: false, isCheckout: true, other: '-B' }],
    ['checkout', '--detach main', { verb: 'switch', to: 'main', create: null, isDetached: true, isCheckout: true }],
    ['checkout', 'main -- .agent', null],
    ['cherry-pick', '-x one two', { verb: 'cherry-pick', commits: ['one', 'two'], other: '-x' }],
    ['revert', '--no-edit HEAD', { verb: 'revert', commits: ['HEAD'] }],
    ['remote', 'update', null],
  ])('%s %s', (verb, line, wish) => expect(wishOf(verb, words(line))).toEqual(wish));
});
