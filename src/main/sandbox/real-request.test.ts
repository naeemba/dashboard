import { mkdirSync, symlinkSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';
import { realPath } from '../app/real-path';
import { agentLinkRefusal, realRequest, unopenedLinkNote } from './real-request';
import { newWorld } from './sandbox-fixture';
import { FIRST_SWITCHES, type SandboxRequest } from './sandbox-request';

// Everything the request names is reached through a link: the disk, and the agent's folder in it.
// Not in the system's temporary folder, where any agent could have made the link.
function linked(agentSettings: boolean, more: Partial<SandboxRequest> = {}) {
  const base = realPath(newWorld());
  const [disk, home, dotfiles] = ['disk', 'home', 'dotfiles'].map((name) => path.join(base, name));
  for (const folder of [disk, home, dotfiles, path.join(disk, 'hooks')]) mkdirSync(folder);
  const link = path.join(base, 'link');
  symlinkSync(disk, link, 'junction');
  symlinkSync(dotfiles, path.join(home, '.agent'), 'junction');
  symlinkSync(path.join(disk, 'hooks'), path.join(dotfiles, 'hooks'), 'junction');
  const request = {
    role: 'worker', worktree: path.join(link, 'one'),
    recipe: { folders: ['~/.agent'], settings: ['~/.agent/settings.json', '~/.agent/hooks/start'].map((name) => ({ path: name, kind: 'file', text: '' })), projectSettings: [] },
    switches: { ...FIRST_SWITCHES, agentSettings }, moreFolders: [path.join(link, 'store')], appFolders: [], cacheFolder: path.join(link, 'cache'), gitFolder: null, agentFolders: [], recordsFolder: path.join(link, 'records'),
    environment: { TMPDIR: path.join(link, 'tmp'), PATH: [link, 'relative'].join(path.delimiter) }, ...more,
  } as SandboxRequest;
  return { base, disk, home, dotfiles, link, answer: realRequest(request, home) };
}

const real = (answer: ReturnType<typeof realRequest>) => {
  if ('refused' in answer) throw new Error(answer.refused);
  return answer;
};

it('names every folder by where it really is, there or not', () => {
  const { disk, dotfiles, answer } = linked(false);
  const { request } = real(answer);
  expect(request).toMatchObject({
    worktree: path.join(disk, 'one'), moreFolders: [path.join(disk, 'store')], cacheFolder: path.join(disk, 'cache'),
    environment: { TMPDIR: path.join(disk, 'tmp'), PATH: [disk, 'relative'].join(path.delimiter) },
  });
  expect(request.recipe.folders).toEqual([dotfiles]);
});

it('names a held file by where it really is, below its open folder', () => {
  const held = [{ path: '~/.agent/store.db', kind: 'file' as const, text: '' }];
  const { dotfiles, answer } = linked(false, { recipe: { folders: ['~/.agent'], settings: [], projectSettings: [], held } });
  const { request } = real(answer);
  expect(request.recipe.held).toEqual([{ path: path.join(dotfiles, 'store.db'), kind: 'file', text: '' }]);
});

it('keeps a link below an open folder in the name of a setting, and says so where the settings are open', () => {
  for (const agentSettings of [false, true]) {
    const { dotfiles, answer } = linked(agentSettings);
    const { request, notes } = real(answer);
    expect(request.recipe.settings.map((one) => one.path)).toEqual([path.join(dotfiles, 'settings.json'), path.join(dotfiles, 'hooks/start')]);
    expect(notes).toEqual(agentSettings ? [unopenedLinkNote(path.join(dotfiles, 'hooks'))] : []);
  }
});

it('refuses a folder reached through a link that lies in one an agent may write', () => {
  const base = realPath(newWorld());
  const [project, home] = ['project', 'home'].map((name) => path.join(base, name));
  for (const folder of [project, home]) mkdirSync(folder);
  const planted = path.join(project, 'planted');
  symlinkSync(home, planted, 'junction');
  // Behind a link of the person's own too.
  const outer = path.join(base, 'outer');
  symlinkSync(planted, outer, 'junction');
  const open = { role: 'main', project } as const;
  for (const folder of [planted, path.join(planted, 'deep'), outer]) {
    expect(linked(false, { ...open, moreFolders: [folder] }).answer).toEqual({ refused: agentLinkRefusal(planted) });
    expect(linked(false, { ...open, cacheFolder: folder }).answer).toEqual({ refused: agentLinkRefusal(planted) });
    expect(linked(false, { ...open, environment: { TMPDIR: folder } }).answer).toEqual({ refused: agentLinkRefusal(planted) });
  }
  // One settings file apart from the agent's folder, opened only with its switch.
  const recipe = { folders: [], settings: [{ path: outer, kind: 'folder' as const }], projectSettings: [] };
  expect(linked(true, { ...open, recipe }).answer).toEqual({ refused: agentLinkRefusal(planted) });
  expect(linked(false, { ...open, recipe }).answer).toHaveProperty('request');
});

it('drops a temporary folder that is no whole path, which would open the folder the app runs in', () => {
  for (const TMPDIR of ['', '.', 'tmp']) {
    expect(real(linked(false, { environment: { TMPDIR, LANG: 'C' } }).answer).request.environment).toEqual({ LANG: 'C' });
  }
});

it('refuses a folder reached through a link another project\'s agent could have made', () => {
  const { base, link } = linked(false);
  expect(linked(false, { agentFolders: [path.join(base, 'elsewhere')] }).answer).not.toHaveProperty('refused');
  const request = { role: 'worker', worktree: path.join(link, 'one'), recipe: { folders: [], settings: [], projectSettings: [] }, switches: FIRST_SWITCHES, gitFolder: null, moreFolders: [], appFolders: [], cacheFolder: path.join(base, 'cache'), recordsFolder: path.join(base, 'records'), environment: {} } as Omit<SandboxRequest, 'agentFolders'> as SandboxRequest;
  expect(realRequest({ ...request, agentFolders: [base] }, base)).toEqual({ refused: agentLinkRefusal(link) });
});
