import { chmodSync, rmSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { git, useGitTestEnvironment } from '../board/create-task-git-fixture';
import { write } from '../sandbox/sandbox-fixture';
import { temporaryFolder } from '../testing/temporary-folder';
import { posixCommandsSuite } from '../testing/windows-skips';
import { sshPlace, type GitPlace } from './address';
import { sshWords } from './helper-remote';
import { outsideRepository } from './outside-repository';
import { reachOf } from './reach';

useGitTestEnvironment();

// What an agent may do at each address, in a project with this config.
async function reaches(config: string, addresses: string[], { personal = '', isGitOpen = false } = {}): Promise<Record<string, string>> {
  const [folder, own] = [temporaryFolder('reach-'), temporaryFolder('reach-own-')];
  git(folder, 'init', '--quiet');
  const gitFolder = path.join(folder, '.git');
  write(path.join(gitFolder, 'config'), `[core]\n\trepositoryformatversion = 0\n${config}`);
  write(path.join(own, 'personal'), personal);
  // The person's ssh settings, as `ssh -G` tells them.
  write(path.join(own, 'bin/ssh'), '#!/bin/sh\ncase $2 in github.com-work) echo "hostname ssh.github.com" ;; *) echo "hostname $2" ;; esac\n');
  chmodSync(path.join(own, 'bin/ssh'), 0o755);
  const repository = await outsideRepository({ folder, gitFolder, isGitOpen, own, hidden: [], environment: { PATH: `${path.join(own, 'bin')}:${process.env.PATH}`, HOME: own, GIT_CONFIG_GLOBAL: path.join(own, 'personal'), GIT_CONFIG_NOSYSTEM: '1' } });
  const at = (address: string): GitPlace => (/^http/.test(address) ? address : sshPlace(address) ?? address);
  try {
    return Object.fromEntries(await Promise.all(addresses.map(async (address) => {
      const { mayRead, mayPush } = await reachOf(at(address), repository);
      return [address, [mayRead && 'read', mayPush && 'push'].filter(Boolean).join(' and ')];
    })));
  } finally {
    repository.remove();
    rmSync(folder, { recursive: true, force: true });
  }
}

const ORIGIN = '[remote "origin"]\n\turl = git@forge.test:owner/project.git\n';

posixCommandsSuite('where an agent goes with the person\'s sign-in', () => {
  it('is the project\'s remote to push, and any repository beside it to read', async () => {
    expect(await reaches(ORIGIN, [
      'git@forge.test:owner/project.git', 'git@forge.test:other/library.git', 'https://forge.test/other/library.git', 'ssh://git@forge.test/other/library',
      'http://forge.test/other/library', 'root@forge.test:other/library', 'ssh://git@forge.test:2222/other/library', 'https://forge.test:8443/other/library',
      'https://forge.test.evil.test/a/b', 'git@elsewhere.test:owner/project.git',
    ])).toEqual({
      'git@forge.test:owner/project.git': 'read and push', 'git@forge.test:other/library.git': 'read', 'https://forge.test/other/library.git': 'read', 'ssh://git@forge.test/other/library': 'read',
      'http://forge.test/other/library': '', 'root@forge.test:other/library': '', 'ssh://git@forge.test:2222/other/library': '', 'https://forge.test:8443/other/library': '',
      'https://forge.test.evil.test/a/b': '', 'git@elsewhere.test:owner/project.git': '',
    });
  });

  it('is no address that two programs read two ways, or that is no repository', async () => {
    const odd = ['https://forge.test\\@evil.test/a/b', 'https://evil.test#@forge.test/a/b', 'https://forge.test/a/b/-/releases/v1/downloads/file', 'https://forge.test/a/../b', 'https://forge.test/a/%2d/b', 'https://forge.test/a?b', 'https://forge.test/'];
    expect(await reaches(ORIGIN, odd)).toEqual(Object.fromEntries(odd.map((address) => [address, ''])));
  });

  it('counts a remote at an ssh alias for the host it stands for', async () => {
    const expected = { 'git@github.com-work:me/library.git': 'read', 'https://github.com/me/library.git': 'read', 'git@github.com:me/library.git': 'read', 'git@gitlab.com:me/library.git': '' };
    expect(await reaches('[remote "origin"]\n\turl = git@github.com-work:me/project.git\n', Object.keys(expected))).toEqual(expected);
  });

  it('is a submodule\'s own address too, as the closed settings have it, and nothing beside it', async () => {
    const config = `${ORIGIN}[submodule "a=b"]\n\turl = https://elsewhere.test/owner/library.git\n`;
    const expected = { 'https://elsewhere.test/owner/library.git': 'read and push', 'https://elsewhere.test/owner/other.git': '' };
    expect(await reaches(config, Object.keys(expected))).toEqual(expected);
    expect(await reaches(config, Object.keys(expected), { isGitOpen: true })).toEqual(expected);
  });

  it('follows the person\'s own rewriting, and a push address of its own', async () => {
    const config = '[remote "origin"]\n\turl = https://forge.test/owner/project.git\n[remote "upstream"]\n\turl = git@forge.test:them/project.git\n\tpushurl = no-pushing\n';
    expect(await reaches(config, ['git@forge.test:owner/project.git', 'https://forge.test/owner/project.git', 'git@forge.test:them/project.git'], { personal: '[url "git@forge.test:"]\n\tpushInsteadOf = https://forge.test/\n' }))
      .toEqual({ 'git@forge.test:owner/project.git': 'read and push', 'https://forge.test/owner/project.git': 'read', 'git@forge.test:them/project.git': 'read' });
  });
});

describe('what git gives to ssh', () => {
  it.each([
    [['-o', 'SendEnv=GIT_PROTOCOL', '-p', '2222', 'git@forge', 'git-upload-pack \'/a/it\'\\\'\'s\'\\!\'b\''], { at: { host: 'git@forge', port: '2222', path: '/a/it\'s!b' }, service: 'git-upload-pack' }],
    [['-4', 'forge', 'git-receive-pack \'~a/b\''], { at: { host: 'forge', port: null, path: '~a/b' }, service: 'git-receive-pack' }],
    [['-G', 'forge'], null], [['forge', 'id'], null], [['forge', 'git-upload-pack \'a\'', 'more'], null],
  ])('%j', (words, expected) => expect(sshWords(words)).toEqual(expected));
});
