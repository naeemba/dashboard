import { describe, expect, it } from 'vitest';
import { hostOfToken, mayHaveSignIn, repositoriesOf, type ForgeRemotes } from './forge-outside';
import { isGitHubs, isOnGitHub } from './gh-command';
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
  const found = (remotes: Record<string, string>, more: Partial<ForgeRemotes> = {}, pushDefault?: string): ReturnType<typeof repositoriesOf> => repositoriesOf({
    remotes: Object.keys(remotes), folder: '/', environment: {},
    setting: (key) => (key === 'remote.pushdefault' ? pushDefault : undefined),
    addresses: () => Promise.resolve(Object.entries(remotes).map(([remote, address]) => ({ remote, address, isPush: true }))),
  }, { first: ['upstream', 'gitlab', 'origin'], isHere: isOnGitLab, named: undefined, tokenHost: undefined, takesToken: () => true, ...more });
  const at = (host: string, owner: string): { host: string; owner: string; name: string } => ({ host, owner, name: 'project' });
  const [mine, theirs] = ['git@git.work.test:me/project.git', 'https://git.work.test/them/project.git'];

  it('looks in upstream before origin, and pushes to origin', async () => {
    expect(await found({ origin: mine, upstream: theirs })).toEqual({ base: at('git.work.test', 'them'), pushedTo: at('git.work.test', 'me'), own: [at('git.work.test', 'them'), at('git.work.test', 'me')], leftOut: [] });
  });

  it('pushes to the remote the person chose', async () => {
    expect((await found({ origin: theirs, fork: mine }, {}, 'fork')).pushedTo).toEqual(at('git.work.test', 'me'));
  });

  it('leaves out a remote on GitHub', async () => {
    expect((await found({ upstream: 'git@github.com:them/project.git', origin: mine })).own).toEqual([at('git.work.test', 'me')]);
    expect(await found({ origin: 'git@github.com:them/project.git' })).toEqual({ base: null, pushedTo: null, own: [], leftOut: [] });
  });

  it('counts only the host a token is for where a remote is on it, as another can be no GitLab', async () => {
    const remotes = { origin: 'git@gitlab.com:me/project.git', upstream: 'https://codeberg.org/them/project.git' };
    const gitLab = at('gitlab.com', 'me');
    expect(await found(remotes, { tokenHost: 'https://GitLab.com/' })).toEqual({ base: gitLab, pushedTo: gitLab, own: [gitLab], leftOut: [{ ...gitLab, host: 'codeberg.org', owner: 'them' }] });
    expect((await found({ origin: mine }, { tokenHost: 'gitlab.com' })).base).toEqual(at('git.work.test', 'me'));
  });

  it('works on origin beside a mirror where no token is in a variable', async () => {
    const remotes = { origin: mine, mirror: 'git@gitlab.com:me/project.git' };
    const tokenHost = (environment: Record<string, string>): string | undefined => hostOfToken(environment, ['GITLAB_TOKEN', 'OAUTH_TOKEN'], 'gitlab.com');
    const without = await found(remotes, { tokenHost: tokenHost({ GITLAB_TOKEN: '' }) });
    const withToken = await found(remotes, { tokenHost: tokenHost({ OAUTH_TOKEN: 'token' }) });
    expect(without).toMatchObject({ base: at('git.work.test', 'me'), leftOut: [] });
    expect(withToken).toMatchObject({ base: at('gitlab.com', 'me'), leftOut: [at('git.work.test', 'me')] });
  });

  it('works on the host the person names before any other, and leaves none out for it', async () => {
    const remotes = { origin: mine, gitlab: 'git@gitlab.com:me/project.git' };
    const [work, mirror] = [at('git.work.test', 'me'), at('gitlab.com', 'me')];
    expect(await found(remotes, { named: 'https://git.work.test/' })).toEqual({ base: work, pushedTo: work, own: [work, mirror], leftOut: [] });
    expect((await found(remotes)).base).toEqual(mirror);
  });

  it.each([
    ['of another name for ssh', 'git@ssh.git.work.test:me/project.git', {}],
    ['of another port', 'https://git.work.test:8443/me/project.git', {}],
    ['that a token leaves out', 'git@ssh.git.work.test:me/project.git', { tokenHost: 'git.work.test' }],
    ['of another forge', 'git@gitlab.com:me/project.git', {}],
  ])('looks for the fork on the host of the base, with origin on a host %s', async (_, origin, more) => {
    expect(await found({ origin, upstream: theirs }, more)).toMatchObject({ base: at('git.work.test', 'them'), pushedTo: at('git.work.test', 'me') });
  });

  it('leaves out for a GitHub Enterprise token only a server it would go to', async () => {
    const remotes = { origin: 'git@ghe.corp:me/project.git', upstream: 'git@github.com:them/project.git', other: 'git@other.corp:me/project.git' };
    const [corp, gitHub, other] = [at('ghe.corp', 'me'), at('github.com', 'them'), at('other.corp', 'me')];
    const on = (host: string): ReturnType<typeof repositoriesOf> => found(remotes, { isHere: isOnGitHub, named: host, tokenHost: host, takesToken: (one) => !isGitHubs(one) });
    expect(await on('ghe.corp')).toEqual({ base: corp, pushedTo: corp, own: [corp, gitHub], leftOut: [other] });
    expect(await on('github.com')).toEqual({ base: gitHub, pushedTo: at('github.com', 'me'), own: [gitHub, corp, other], leftOut: [] });
  });
});
