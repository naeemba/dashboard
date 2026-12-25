import { mkdirSync, symlinkSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';
import { realPath } from '../app/real-path';
import { temporaryFolder } from '../testing/temporary-folder';
import { realRequest } from './real-request';
import { FIRST_SWITCHES, type SandboxRequest } from './sandbox-request';

// Everything the request names is reached through a link: the disk, and the agent's folder in it.
function linked(agentSettings: boolean) {
  const base = realPath(temporaryFolder('real-request-'));
  const [disk, home, dotfiles] = ['disk', 'home', 'dotfiles'].map((name) => path.join(base, name));
  for (const folder of [disk, home, dotfiles, path.join(disk, 'hooks')]) mkdirSync(folder);
  const link = path.join(base, 'link');
  symlinkSync(disk, link, 'junction');
  symlinkSync(dotfiles, path.join(home, '.agent'), 'junction');
  symlinkSync(path.join(disk, 'hooks'), path.join(dotfiles, 'hooks'), 'junction');
  const request: SandboxRequest = {
    role: 'worker', worktree: path.join(link, 'one'),
    recipe: { folders: ['~/.agent'], settings: ['~/.agent/settings.json', '~/.agent/hooks/start'].map((name) => ({ path: name, kind: 'file', text: '' })), projectSettings: [] },
    switches: { ...FIRST_SWITCHES, agentSettings }, moreFolders: [path.join(link, 'store')], appFolders: [], cacheFolder: path.join(link, 'cache'), recordsFolder: path.join(link, 'records'),
    environment: { TMPDIR: path.join(link, 'tmp'), PATH: [link, 'relative'].join(path.delimiter) },
  };
  return { disk, dotfiles, real: realRequest(request, home) };
}

it('names every folder by where it really is, there or not', () => {
  const { disk, dotfiles, real } = linked(false);
  expect(real).toMatchObject({
    worktree: path.join(disk, 'one'), moreFolders: [path.join(disk, 'store')], cacheFolder: path.join(disk, 'cache'),
    environment: { TMPDIR: path.join(disk, 'tmp'), PATH: [disk, 'relative'].join(path.delimiter) },
  });
  expect(real.recipe.folders).toEqual([dotfiles]);
});

it('keeps a link below an open folder in the name of a closed setting, and follows it for an open one', () => {
  const closed = linked(false);
  expect(closed.real.recipe.settings.map((one) => one.path)).toEqual([path.join(closed.dotfiles, 'settings.json'), path.join(closed.dotfiles, 'hooks/start')]);
  const open = linked(true);
  expect(open.real.recipe.settings.map((one) => one.path)).toEqual([path.join(open.dotfiles, 'settings.json'), path.join(open.disk, 'hooks/start')]);
});
