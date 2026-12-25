import { expect, it, vi } from 'vitest';
import { channels } from '../app/channels';
import { registerWithIpc } from './window-channels';

const callbacks = vi.hoisted(() => new Map<string, (...channelArguments: unknown[]) => unknown>());
vi.mock('electron', () => ({
  ipcMain: {
    handle: (channel: string, callback: (...channelArguments: unknown[]) => unknown) => callbacks.set(channel, callback),
    on: (channel: string, callback: (...channelArguments: unknown[]) => unknown) => callbacks.set(channel, callback),
  },
}));

it('keeps the client-local channels on the table while a remote host is set', async () => {
  const table = channels();
  const seen: string[] = [];
  table.handle('settings:read', () => { seen.push('table:settings:read'); });
  table.handle('board:read', () => { seen.push('table:board:read'); });
  const remote = {
    invoke: async (channel: string) => { seen.push(`remote:${channel}`); },
    send: () => {},
  };
  callbacks.clear();
  registerWithIpc(table, () => remote);
  await callbacks.get('settings:read')!({}, 1);
  await callbacks.get('board:read')!({}, '/code/api');
  expect(seen).toEqual(['table:settings:read', 'remote:board:read']);

  seen.length = 0;
  callbacks.clear();
  registerWithIpc(table, () => null);
  await callbacks.get('settings:read')!({});
  await callbacks.get('board:read')!({});
  expect(seen).toEqual(['table:settings:read', 'table:board:read']);
});
