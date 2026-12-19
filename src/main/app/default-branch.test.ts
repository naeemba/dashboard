import { describe, expect, it } from 'vitest';
import { baseNamed, chosenRemote, defaultBranch } from './default-branch';

describe('defaultBranch', () => {
  it('takes <remote>/HEAD, sliced rather than matched', () => {
    expect(defaultBranch('a.b', 'a.b/trunk', () => false)).toBe('trunk');
  });

  it('falls back to main, then master', () => {
    expect(defaultBranch('origin', null, (name) => name === 'master')).toBe('master');
    expect(defaultBranch('origin', null, () => true)).toBe('main');
  });

  it('answers null when the remote has neither', () => {
    expect(defaultBranch('origin', null, () => false)).toBeNull();
  });
});

describe('chosenRemote', () => {
  it('takes the remote project set --base named, over origin and the tracked default', () => {
    expect(chosenRemote(['github-deprecated', 'gitlab'], ['github-deprecated', null], 'gitlab')).toBe('gitlab');
    expect(chosenRemote(['origin', 'gitlab'], [null, null], 'gitlab')).toBe('gitlab');
  });

  it('passes over a named remote that is no longer listed', () => {
    expect(chosenRemote(['origin', 'mirror'], [null, null], 'gitlab')).toBe('origin');
  });

  it('takes origin whenever there is one, whatever the local main tracks', () => {
    expect(chosenRemote(['upstream', 'origin'], ['upstream', null], null)).toBe('origin');
  });

  it('takes the only remote', () => {
    expect(chosenRemote(['gitlab'], [null, null], null)).toBe('gitlab');
  });

  it('takes the remote the local main, then master, tracks among several without origin', () => {
    expect(chosenRemote(['gitlab', 'mirror'], ['.', 'mirror'], null)).toBe('mirror');
    expect(chosenRemote(['gitlab', 'mirror'], ['gitlab', 'mirror'], null)).toBe('gitlab');
  });

  it('falls back to origin among several with no tracked default, or none', () => {
    expect(chosenRemote(['gitlab', 'mirror'], [null, null], null)).toBe('origin');
    expect(chosenRemote([], [null, null], null)).toBe('origin');
  });
});

describe('baseNamed', () => {
  it('reads <remote>/<branch> when it starts with a listed remote', () => {
    expect(baseNamed('gitlab/develop', ['github-deprecated', 'gitlab'])).toEqual({ remote: 'gitlab', branch: 'develop' });
    expect(baseNamed('gitlab/release/2.0', ['gitlab'])).toEqual({ remote: 'gitlab', branch: 'release/2.0' });
  });

  it('takes the longest remote, for one whose name has a slash', () => {
    expect(baseNamed('team/a/develop', ['team', 'team/a'])).toEqual({ remote: 'team/a', branch: 'develop' });
  });

  it('reads anything else as a branch on the project\'s remote', () => {
    expect(baseNamed('develop', ['origin'])).toEqual({ remote: null, branch: 'develop' });
    expect(baseNamed('feature/x', ['origin'])).toEqual({ remote: null, branch: 'feature/x' });
    expect(baseNamed('gitlab/', ['gitlab'])).toEqual({ remote: null, branch: 'gitlab/' });
  });
});
