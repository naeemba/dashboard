import { rmSync } from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { git, useGitTestEnvironment } from '../board/create-task-git-fixture';
import { write } from '../sandbox/sandbox-fixture';
import { temporaryFolder } from '../testing/temporary-folder';
import type { DoorRequest } from './door-protocol';
import { frames } from './frames';
import { lfsPlace } from './helper-lfs';
import { carryLfs, lfsSettings } from './lfs-outside';
import type { OutsideRepository, ProjectAddress } from './outside-repository';
import type { PushesTo } from './pushed-refs';
import { realGit } from './real-git';

useGitTestEnvironment();

const repositoryWith = (...addresses: ProjectAddress[]): OutsideRepository => ({
  folder: '/nowhere', environment: { PATH: '' }, setting: () => undefined, addresses: () => Promise.resolve(addresses), lfsServers: () => Promise.resolve(['https://files.test/x']), remotes: [], allNames: [], remove: () => undefined,
});
const remote = (address: string): ProjectAddress => ({ remote: 'origin', address, isPush: true });

describe('the settings that hand the files of Git LFS to the app', () => {
  it('cover the whole server of a remote, by both ways and as it is written', async () => {
    const settings = Object.fromEntries(await lfsSettings(repositoryWith(remote('ssh://git@Forge.test:2222/owner/project.git')), '/door/helper'));
    expect(settings).toMatchObject({
      'lfs.customtransfer.dashboard.path': '/door/helper',
      'lfs.https://Forge.test.standalonetransferagent': 'dashboard', 'lfs.https://forge.test.standalonetransferagent': 'dashboard',
      'lfs.ssh://Forge.test:2222.sshtransfer': 'never', 'lfs.ssh://git@forge.test.sshtransfer': 'never',
    });
  });

  it('cover only the very address of a submodule or a server for the files', async () => {
    const other = (address: string): ProjectAddress => ({ remote: null, address, isPush: true });
    const settings = await lfsSettings(repositoryWith(other('git@a.test:owner/part.git'), other('/a/folder')), '/door/helper');
    expect(settings.slice(1)).toEqual([
      ['lfs.https://a.test/owner/part.git.standalonetransferagent', 'dashboard'], ['lfs.ssh://a.test/owner/part.git.sshtransfer', 'never'],
      ['lfs.https://files.test/x.standalonetransferagent', 'dashboard'],
    ]);
  });
});

describe('a file of Git LFS is refused outside', () => {
  type Lfs = Extract<DoorRequest, { type: 'lfs' }>;
  const fine: Lfs = { type: 'lfs', operation: 'upload', at: 'https://forge.test/owner/project.git', isServer: false, oid: 'a'.repeat(64), size: 1 };
  const refusal = async (request: object, pushesTo: PushesTo = 'any', known = 'https://forge.test/owner/project.git'): Promise<unknown> =>
    carryLfs({ ...fine, ...request }, repositoryWith(remote(known)), { pushesTo }, { incoming: frames(Readable.from([])), outgoing: process.stdout, gone: new Promise(() => undefined) });

  it.each([{ oid: '../../x' }, { oid: 'A'.repeat(64) }, { size: -1 }, { size: '1' }, { operation: 'verify' }])('for %j', async (request) => {
    expect(await refusal(request)).toEqual({ refused: 'this is no file as Git LFS names one' });
  });

  it('to one who pushes nothing', async () => {
    expect(await refusal({}, { ownBranch: null })).toHaveProperty('refused', expect.stringContaining('this one was started on none'));
  });

  it('where the project has no remote', async () => {
    expect(await refusal({ operation: 'download', at: 'https://other.test/a/b.git' })).toHaveProperty('refused', expect.stringContaining('is not on a server'));
    // A fork that keeps its files with the project it is from.
    expect(await refusal({ at: 'https://forge.test/first/project.git/info/lfs', isServer: true })).toEqual({ refused: expect.stringContaining('https://forge.test/first/project.git is no remote') as string });
  });

  it('at an address the project only fetches from, whatever the agent calls it', async () => {
    const fetched = 'https://forge.test/owner/project.git';
    const repository = repositoryWith({ remote: 'origin', address: fetched, isPush: false });
    for (const isServer of [true, false]) {
      expect(await carryLfs({ ...fine, isServer }, repository, { pushesTo: 'any' }, { incoming: frames(Readable.from([])), outgoing: process.stdout, gone: new Promise(() => undefined) })).toHaveProperty('refused', expect.stringMatching(/is no remote|is not in the project's/));
    }
  });

  it('for an address git-lfs could read another way', async () => {
    expect(await refusal({ operation: 'download', at: { host: 'git@forge.test', port: null, path: 'a:b/c.git' } }, 'any', 'git@forge.test:owner/project.git')).toHaveProperty('refused', expect.stringContaining('written like that'));
  });
});

describe('where git-lfs would go', () => {
  const place = (operation: 'upload' | 'download', prepare: (folder: string) => void, name = 'origin'): ReturnType<typeof lfsPlace> => {
    const folder = temporaryFolder('lfs-place-');
    git(folder, 'init', '--quiet');
    git(folder, 'remote', 'add', 'origin', 'https://forge.test/a/b.git');
    prepare(folder);
    return lfsPlace(realGit('git', ['-C', folder]), operation, name);
  };
  const committed = (folder: string, url: string): void => write(path.join(folder, '.lfsconfig'), `[lfs]\n\turl = ${url}\n`);

  it('is the remote, by its push address for a push and after insteadOf', () => {
    const prepare = (folder: string): void => {
      git(folder, 'config', 'remote.origin.pushurl', 'work:a/b.git');
      git(folder, 'config', 'url.git@forge.test:.insteadOf', 'work:');
    };
    expect(place('download', prepare)).toEqual({ at: 'https://forge.test/a/b.git', isServer: false });
    expect(place('upload', prepare)).toEqual({ at: { host: 'git@forge.test', port: null, path: 'a/b.git' }, isServer: false });
    expect(place('upload', prepare, 'work:c/d.git')).toEqual({ at: { host: 'git@forge.test', port: null, path: 'c/d.git' }, isServer: false });
  });

  it('is the server a setting names, git\'s own before .lfsconfig', () => {
    expect(place('upload', (folder) => { committed(folder, 'https://one.test/x'); })).toEqual({ at: 'https://one.test/x', isServer: true });
    expect(place('upload', (folder) => { committed(folder, 'https://one.test/x'); git(folder, 'config', 'lfs.url', 'https://two.test/x'); })).toEqual({ at: 'https://two.test/x', isServer: true });
    expect(place('download', (folder) => { git(folder, 'config', 'lfs.pushurl', 'https://two.test/x'); git(folder, 'config', 'remote.origin.lfsurl', 'https://three.test/x'); })).toEqual({ at: 'https://three.test/x', isServer: true });
  });

  it('is read from the staged .lfsconfig where a checkout has not written it yet', () => {
    expect(place('download', (folder) => {
      committed(folder, 'https://one.test/x');
      git(folder, 'add', '.lfsconfig');
      rmSync(path.join(folder, '.lfsconfig'));
    })).toEqual({ at: 'https://one.test/x', isServer: true });
  });
});
