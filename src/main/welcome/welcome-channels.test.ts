import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { WELCOME_CHANNELS, type WelcomeRead } from '../../shared/welcome/welcome';
import { channels } from '../app/channels';
import { temporaryFolder } from '../testing/temporary-folder';
import { registerWelcome } from './welcome-channels';

const folder = temporaryFolder('welcome-channels-');

function door(name: string, settings?: string) {
  const home = join(folder, name);
  const settingsFile = join(home, 'settings.json');
  const repositories = ['open', 'other'].map((project) => join(home, 'Projects', project));
  for (const path of repositories) {
    mkdirSync(join(path, '.git'), { recursive: true });
    writeFileSync(join(path, '.git', 'HEAD'), '');
  }
  if (settings !== undefined) writeFileSync(settingsFile, settings);
  const at: { picked: string | null } = { picked: null };
  const table = channels();
  registerWelcome(table, {
    isDue: true, settingsFile, home,
    searchPath: async () => folder,
    ask: () => Promise.reject(new Error('no agent is installed')),
    openProjects: () => [repositories[0]],
    chooseFolder: async () => at.picked,
  });
  const call = (channel: string, ...words: unknown[]): Promise<unknown> => table.invoke('local', channel, words);
  return { at, call, home, stored: () => readFileSync(settingsFile, 'utf8') };
}

it('is due once a launch', async () => {
  const { call } = door('due');
  expect([await call(WELCOME_CHANNELS.due), await call(WELCOME_CHANNELS.due)]).toEqual([true, false]);
});

it('keeps a choice in the settings file, and reads it back', async () => {
  const { call, stored } = door('keep', '{"theme":"nord"}');
  await call(WELCOME_CHANNELS.profile, { permissions: { level: 'ask', sandbox: {} } });
  expect(JSON.parse(stored())).toMatchObject({ theme: 'nord', profiles: { everyday: { level: 'ask' } } });
  expect((await call(WELCOME_CHANNELS.read) as WelcomeRead).profile).toMatchObject({ level: 'ask' });
});

it('reads a settings file with a mistake in it as empty, and leaves it as it is', async () => {
  const { call, stored } = door('mistake', '{"theme":');
  expect(await call(WELCOME_CHANNELS.read)).toMatchObject({ profile: null, ruled: [] });
  expect(await call(WELCOME_CHANNELS.profile, { permissions: { level: 'ask', sandbox: {} } })).toHaveProperty('refused');
  expect(stored()).toBe('{"theme":');
});

it('offers the repositories that are not open yet, and says which folder was picked', async () => {
  const { at, call, home } = door('projects');
  expect(await call(WELCOME_CHANNELS.repositories)).toMatchObject([{ name: 'other' }]);
  expect(await call(WELCOME_CHANNELS.folder)).toBeNull();
  at.picked = join(home, 'Projects', 'other');
  expect(await call(WELCOME_CHANNELS.folder)).toEqual({ name: 'other', path: at.picked, place: '~/Projects/other' });
});
