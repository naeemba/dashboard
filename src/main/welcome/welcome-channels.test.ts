import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it, onTestFinished, vi } from 'vitest';
import { AGENTS_CHANNEL, WELCOME_CHANNELS, type WelcomeAgent, type WelcomeRead } from '../../shared/welcome/welcome';
import { channels } from '../app/channels';
import { missingSandbox } from '../sandbox/missing-sandbox';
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
  const at: { picked: string | null; written: number; machine: () => Promise<string | null> } = { picked: null, written: 0, machine: () => Promise.resolve(null) };
  const table = channels();
  registerWelcome(table, {
    isDue: true, settingsFile, home,
    searchPath: async () => process.env.PATH ?? '',
    ask: () => Promise.reject(new Error('no agent is installed')),
    machineRefusal: () => at.machine(),
    openProjects: () => [repositories[0]],
    chooseFolder: async () => at.picked,
    profileWritten: () => { at.written += 1; },
  });
  const call = (channel: string, ...words: unknown[]): Promise<unknown> => table.invoke('local', channel, words);
  return { at, call, home, stored: () => readFileSync(settingsFile, 'utf8') };
}

it('has the same list of agents for an agent\'s screen', async () => {
  const { call } = door('agents');
  expect((await call(AGENTS_CHANNEL) as WelcomeAgent[]).map(({ id }) => id)).toEqual((await call(WELCOME_CHANNELS.read) as WelcomeRead).agents.map(({ id }) => id));
});

it('is due once a launch', async () => {
  const { call } = door('due');
  expect([await call(WELCOME_CHANNELS.due), await call(WELCOME_CHANNELS.due)]).toEqual([true, false]);
});

it('keeps a choice in the settings file, and reads it back', async () => {
  const { at, call, stored } = door('keep', '{"theme":"nord"}');
  await call(WELCOME_CHANNELS.profile, { permissions: { level: 'ask', sandbox: {} } });
  expect(JSON.parse(stored())).toMatchObject({ theme: 'nord', profiles: { everyday: { level: 'ask' } } });
  expect(at.written).toBe(1);
  expect((await call(WELCOME_CHANNELS.read) as WelcomeRead).profile).toMatchObject({ level: 'ask' });
});

it('names the agent of new chats from the settings alone', async () => {
  const { call } = door('everyday');
  expect(await call(WELCOME_CHANNELS.everyday)).toEqual({ profile: null, ruled: [], agentName: null });
  await call(WELCOME_CHANNELS.profile, { agent: 'opencode', model: 'openai/large' });
  expect(await call(WELCOME_CHANNELS.everyday)).toMatchObject({ profile: { agent: 'opencode', model: 'openai/large' }, agentName: 'OpenCode' });
});

it('reads a settings file with a mistake in it as empty, and leaves it as it is', async () => {
  const { at, call, stored } = door('mistake', '{"theme":');
  expect(await call(WELCOME_CHANNELS.read)).toMatchObject({ profile: null, ruled: [] });
  expect(await call(WELCOME_CHANNELS.profile, { permissions: { level: 'ask', sandbox: {} } })).toHaveProperty('refused');
  expect(stored()).toBe('{"theme":');
  expect(at.written).toBe(0);
});

// On any machine but one with the sandbox's programs, their absence is told first.
it.skipIf(missingSandbox(process.platform, process.env.PATH ?? '') !== null)('says that the sandbox does not work with no agent there, and tries again only when nothing could, once per cool-down', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  onTestFinished(() => { vi.useRealTimers(); });
  const { at, call } = door('machine');
  const unprotected = async () => (await call(WELCOME_CHANNELS.read) as WelcomeRead).unprotected;
  let tries = 0;
  at.machine = () => {
    tries += 1;
    return Promise.reject(new Error('no runner'));
  };
  for (let read = 0; read < 5; read += 1) expect(await unprotected()).toBeNull();
  expect(tries).toBe(1);
  vi.setSystemTime(Date.now() + 30_000);
  at.machine = () => Promise.resolve('No namespaces');
  await expect.poll(unprotected).toBe('No namespaces');
  at.machine = () => Promise.resolve(null);
  expect(await unprotected()).toBe('No namespaces');
});

it('offers the repositories that are not open yet, and says which folder was picked', async () => {
  const { at, call, home } = door('projects');
  expect(await call(WELCOME_CHANNELS.repositories)).toMatchObject([{ name: 'other' }]);
  expect(await call(WELCOME_CHANNELS.folder)).toBeNull();
  at.picked = join(home, 'Projects', 'other');
  expect(await call(WELCOME_CHANNELS.folder)).toEqual({ name: 'other', path: at.picked, place: '~/Projects/other' });
});
