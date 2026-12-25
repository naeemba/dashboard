import { describe, expect, it } from 'vitest';
import { mayHaveSignIn, repositoriesOf } from './forge-outside';
import { isOnGitLab } from './glab-command';

const own = [{ host: 'git.work.test', owner: 'group', name: 'project' }];

describe('who gets a sign-in with no host to its name', () => {
  it.each([
    ['the host the person names', 'gitlab.com', 'gitlab.com', false, true],
    ['the same, with the git settings open', 'gitlab.com', 'gitlab.com', true, true],
    ['the same, written as an address', 'gitlab.com', 'HTTPS://GitLab.com/', true, true],
    ['a host the project has a remote on', 'git.work.test', 'gitlab.com', false, true],
    ['one the agent can have made the remote for', 'git.work.test', 'gitlab.com', true, false],
    ['a host nobody named', 'elsewhere.test', 'gitlab.com', false, false],
    ['a host with none named', 'elsewhere.test', undefined, false, false],
  ])('%s', (_, host, named, isGitOpen, expected) => expect(mayHaveSignIn(host, named, own, isGitOpen)).toBe(expected));
});

describe('the repositories of a project on its forge', () => {
  const found = (remotes: Record<string, string>, named?: string, pushDefault?: string): ReturnType<typeof repositoriesOf> => repositoriesOf({
    remotes: Object.keys(remotes), folder: '/', environment: {},
    setting: (key) => (key === 'remote.pushdefault' ? pushDefault : undefined),
    addresses: (remote) => Promise.resolve([remotes[remote]]),
  }, ['upstream', 'origin'], isOnGitLab, named);
  const at = (host: string, owner: string): { host: string; owner: string; name: string } => ({ host, owner, name: 'project' });
  const [mine, theirs] = ['git@git.work.test:me/project.git', 'https://git.work.test/them/project.git'];

  it('looks in upstream before origin, and pushes to origin', async () => {
    expect(await found({ origin: mine, upstream: theirs })).toEqual({ base: at('git.work.test', 'them'), pushedTo: at('git.work.test', 'me'), own: [at('git.work.test', 'them'), at('git.work.test', 'me')] });
  });

  it('pushes to the remote the person chose', async () => {
    expect((await found({ origin: theirs, fork: mine }, undefined, 'fork')).pushedTo).toEqual(at('git.work.test', 'me'));
  });

  it('leaves out a remote on GitHub', async () => {
    expect((await found({ upstream: 'git@github.com:them/project.git', origin: mine })).own).toEqual([at('git.work.test', 'me')]);
    expect(await found({ origin: 'git@github.com:them/project.git' })).toEqual({ base: null, pushedTo: null, own: [] });
  });

  it('counts only the host the person names where a remote is on it, as another can be no GitLab', async () => {
    const remotes = { origin: 'git@gitlab.com:me/project.git', upstream: 'https://codeberg.org/them/project.git' };
    const gitLab = at('gitlab.com', 'me');
    expect(await found(remotes, 'https://GitLab.com/')).toEqual({ base: gitLab, pushedTo: gitLab, own: [gitLab] });
    expect((await found({ origin: mine }, 'gitlab.com')).base).toEqual(at('git.work.test', 'me'));
  });
});
