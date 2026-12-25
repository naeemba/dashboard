import { createServer } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { channels } from '../app/channels';
import { startHost, type HeldByMain } from './host-wiring';
import { screens } from '../../shared/remote-host/screens';
import type { Settings } from '../../shared/settings/settings';
import { off } from '../../shared/testing/features-off';
import { until } from '../../shared/testing/until';

vi.mock('../../shared/features/is-feature-on', () => import('../../shared/testing/features-off'));

const heldWith = (port: number | null, said: string[] = []) => ({
  table: channels(), version: '1', screenCopies: new Map(), shells: new Map(), screens: screens(),
  settings: () => ({ host: { port, bind: '127.0.0.1', token: 't' } }) as Settings,
  projects: () => ({ projects: [], panes: [] }), worktrees: () => ({ entries: [], paneDirectories: {} }),
  usage: () => 'usage' as never, log: ({ message }) => { said.push(message); }, hold: () => undefined, forgetLayout: () => undefined,
}) as HeldByMain;

const freePort = (): Promise<number> => new Promise((resolve) => {
  const probe = createServer().listen(0, '127.0.0.1', () => {
    const { port } = probe.address() as { port: number };
    probe.close(() => resolve(port));
  });
});

// Whether something listens on the port: a second listener is refused one.
const taken = (port: number): Promise<boolean> => new Promise((resolve) => {
  const probe = createServer().once('error', () => resolve(true)).listen(port, '127.0.0.1', () => probe.close(() => resolve(false)));
});

describe('startHost', () => {
  let host: ReturnType<typeof startHost> = null;
  afterEach(() => { host?.close(); });

  it('listens on nothing when the settings give no port', () => {
    expect(startHost(heldWith(null))).toBeNull();
  });

  it('closes its port when turned off, and listens again when turned on', async () => {
    const port = await freePort();
    const said: string[] = [];
    const listened = (times: number) => until(() => said.filter((line) => line.startsWith('Listening')).length === times);
    host = startHost(heldWith(port, said));
    await listened(1);
    host?.follow();
    off.add('remote-host');
    host?.follow();
    host?.broadcast('projects:change', []);
    expect(await taken(port)).toBe(false);
    off.clear();
    host?.follow();
    await listened(2);
    expect(await taken(port)).toBe(true);
  });
});
