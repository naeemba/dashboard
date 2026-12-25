import { describe, expect, it } from 'vitest';
import { addressKind, repositoryAt, serverOf, sshPlace } from './address';

describe('an address of a remote', () => {
  it.each([
    ['git@github.com:owner/name.git', 'ssh'], ['ssh://git@forge:22/owner/name', 'ssh'], ['work:owner/name', 'ssh'], ['[::1]:owner/name', 'ssh'],
    ['https://github.com/owner/name', 'http'], ['HTTP://forge/name', 'http'],
    ['/srv/git/name', null], ['../name', null], ['./a:b', null], ['git://forge/name', null], ['file:///srv/name', null], ['ext::sh -c "id"', null],
  ])('%s needs %s', (address, kind) => expect(addressKind(address)).toBe(kind));

  it.each([
    ['git@forge:owner/name.git', { host: 'git@forge', port: null, path: 'owner/name.git' }],
    ['ssh://git@forge:2222/owner/a%20name', { host: 'git@forge', port: '2222', path: '/owner/a name' }],
    ['ssh://forge/~person/name', { host: 'forge', port: null, path: '~person/name' }],
    ['[git@forge:2222]:owner/name', { host: 'git@forge', port: '2222', path: 'owner/name' }],
    ['git@[::1]:name', { host: 'git@::1', port: null, path: 'name' }],
  ])('%s is a place for ssh', (address, place) => expect(sshPlace(address)).toEqual(place));

  it.each(['-oProxyCommand=id:name', 'git@-oProxyCommand=id:name', 'ssh://-oProxyCommand=id/name', 'forge:--upload-pack=id', 'ssh://forge/%zz', 'https://forge/name'])(
    '%s is none', (address) => expect(sshPlace(address)).toBeNull(),
  );

  it.each([
    ['git@Forge.test:owner/name', 'ssh://git@forge.test', 'forge.test'], ['ssh://git@forge.test:22/owner/name', 'ssh://git@forge.test', 'forge.test'],
    ['ssh://person@forge.test:2222/name', 'ssh://person@forge.test:2222', 'forge.test'], ['ssh://git@ssh.github.com:443/owner/name', 'ssh://git@github.com', 'github.com'],
    ['https://person@Forge.test:443/owner/name', 'https://forge.test', 'forge.test'], ['http://forge.test:3000/name', 'http://forge.test:3000', 'forge.test'],
  ])('%s is on the server %s', (address, server, name) => expect(serverOf(address)).toEqual({ server, name }));

  it.each([
    ['git@GitHub.com:owner/name.git', { host: 'github.com', owner: 'owner', name: 'name' }],
    ['ssh://git@ssh.github.com:443/owner/name.git', { host: 'github.com', owner: 'owner', name: 'name' }],
    ['https://person:word@forge.example:8443/owner/name/', { host: 'forge.example:8443', owner: 'owner', name: 'name' }],
    ['git@altssh.gitlab.com:group/name.git', { host: 'gitlab.com', owner: 'group', name: 'name' }],
    ['https://forge.example/group/below/name.git', { host: 'forge.example', owner: 'group/below', name: 'name' }], ['https://forge.example/name', null], ['/srv/owner/name', null],
  ])('%s leads to a repository', (address, repository) => expect(repositoryAt(address)).toEqual(repository));
});
