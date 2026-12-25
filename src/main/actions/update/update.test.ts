import { describe, expect, it, vi } from 'vitest';
import type { DownloadProgress, Release, UpdateState } from '../../../shared/app/update';
import { bind } from '../action';
import { scheduledCheck, updateCheck } from './check';
import { updateDownload } from './download';
import { updateInstall } from './install';
import { installReplaced, restartRequests, updateRebuilt } from './rebuilt';
import { APP_RESTART_REQUEST } from '../../workers/app-handshake';
import { updateRestart } from './restart';
import { updateTerminals } from './terminals';
import { paneKey } from '../../panes/pane-host-protocol';

const RELEASE: Release = { version: '2.45.0', notes: [], url: 'https://example.com', assets: [] };
const ANSWER = { tag_name: 'v2.45.0', html_url: 'https://example.com', body: '', assets: [] };

function held(initial: UpdateState) {
  let state = initial;
  const set = vi.fn((next: UpdateState) => { state = next; });
  return { state: () => state, set, preReleases: () => false };
}

describe('update.check', () => {
  it('says a newer release is out, and nothing for this build\'s own', async () => {
    const ports = held({ kind: 'none' });
    const newer = bind(updateCheck, { ...ports, latest: async () => ANSWER, running: '2.44.0+acf504ceef1b', refusal: () => null });
    await expect(newer.call({})).resolves.toEqual({ output: 'v2.45.0 is out' });
    expect(ports.state()).toEqual({ kind: 'available', release: { ...RELEASE, notes: [] } });
    const same = bind(updateCheck, { ...ports, latest: async () => ANSWER, running: '2.45.0+0123456789ab', refusal: () => null });
    await same.call({});
    expect(ports.state()).toEqual({ kind: 'none' });
  });

  it('tells a machine that cannot install the release why, rather than offering it', async () => {
    const ports = held({ kind: 'none' });
    const refusal = () => ({ refused: 'this is a development run' });
    const check = bind(updateCheck, { ...ports, latest: async () => ANSWER, running: '2.44.0+x', refusal });
    await expect(check.call({})).resolves.toEqual({ refused: 'this is a development run' });
    expect(ports.state()).toEqual({ kind: 'none' });
  });

  it('asks for pre-releases only with the row on, and offers an alpha the next one', async () => {
    const alpha = { ...ANSWER, tag_name: 'v3.0.0-alpha.2' };
    const latest = vi.fn(async (preReleases: boolean) => (preReleases ? [ANSWER, alpha] : ANSWER));
    const ports = { ...held({ kind: 'none' }), latest, running: '3.0.0-alpha.1+x', refusal: () => null };
    await expect(bind(updateCheck, { ...ports, preReleases: () => true }).call({})).resolves.toEqual({ output: 'v3.0.0-alpha.2 is out' });
    expect(ports.state()).toMatchObject({ kind: 'available', release: { version: '3.0.0-alpha.2' } });
    // Off again, the alpha offered is taken back, and the dialog says why rather than "is the newest release".
    await expect(bind(updateCheck, ports).call({}))
      .resolves.toEqual({ refused: 'this is a pre-release, and pre-releases are off on the settings screen: only a stable release is looked for' });
    expect(ports.state()).toEqual({ kind: 'none' });
    expect(latest.mock.calls).toEqual([[true], [false]]);
  });

  it('leaves a downloaded release alone', async () => {
    const ports = held({ kind: 'staged', release: RELEASE });
    const latest = vi.fn(async () => ANSWER);
    await bind(updateCheck, { ...ports, latest, running: '2.44.0+x', refusal: () => null }).call({});
    expect(latest).not.toHaveBeenCalled();
    expect(ports.set).not.toHaveBeenCalled();
  });

  it('leaves a download that started while GitHub was answering alone', async () => {
    const ports = held({ kind: 'available', release: RELEASE });
    const latest = async () => {
      ports.set({ kind: 'downloading', release: RELEASE });
      ports.set.mockClear();
      return ANSWER;
    };
    await expect(bind(updateCheck, { ...ports, latest, running: '2.44.0+x', refusal: () => null }).call({}))
      .resolves.toEqual({ output: 'v2.45.0 is already on its way' });
    expect(ports.set).not.toHaveBeenCalled();
    expect(ports.state().kind).toBe('downloading');
  });
});

describe('the scheduled check', () => {
  it('asks nothing while the settings row is off, and logs a failure', async () => {
    const check = vi.fn(async () => { throw new Error('GitHub answered 503'); });
    const warn = vi.fn();
    scheduledCheck(() => false, check, warn)();
    expect(check).not.toHaveBeenCalled();
    scheduledCheck(() => true, check, warn)();
    await vi.waitFor(() => expect(warn).toHaveBeenCalledWith('update check failed: GitHub answered 503'));
  });
});

describe('update.download', () => {
  it('stages an available release and says so', async () => {
    const ports = held({ kind: 'available', release: RELEASE });
    const stage = vi.fn(async () => undefined);
    await expect(bind(updateDownload, { ...ports, stage }).call({})).resolves.toEqual({ output: 'v2.45.0 is ready: restart to update' });
    expect(ports.set.mock.calls.map(([next]) => next.kind)).toEqual(['downloading', 'staged']);
  });

  it('says how far the download is, once for each figure shown', async () => {
    const ports = held({ kind: 'available', release: RELEASE });
    const MB = 1024 * 1024;
    const stage = vi.fn(async (_release: Release, progress: (progress: DownloadProgress) => void) => {
      for (const received of [20 * MB, 20 * MB + 1, 21 * MB]) progress({ received, total: 300 * MB });
    });
    await bind(updateDownload, { ...ports, stage }).call({});
    expect(ports.set.mock.calls.map(([next]) => ('progress' in next ? next.progress?.received : next.kind)))
      .toEqual(['downloading', 20 * MB, 21 * MB, 'staged']);
  });

  it('puts a failed download back as available, with the failure', async () => {
    const ports = held({ kind: 'available', release: RELEASE });
    const stage = vi.fn(async () => { throw new Error('came down short'); });
    await expect(bind(updateDownload, { ...ports, stage }).call({})).rejects.toThrow('came down short');
    expect(ports.state()).toEqual({ kind: 'available', release: RELEASE, failure: 'Not downloaded: came down short' });
  });

  it('refuses with nothing to download', async () => {
    const stage = vi.fn();
    await expect(bind(updateDownload, { ...held({ kind: 'none' }), stage }).call({})).resolves.toEqual({ refused: 'there is no newer release to download' });
    await expect(bind(updateDownload, { ...held({ kind: 'downloading', release: RELEASE }), stage }).call({}))
      .resolves.toEqual({ refused: 'v2.45.0 is already downloading' });
    expect(stage).not.toHaveBeenCalled();
  });
});

describe('update.restart', () => {
  it('checks the staged app, then asks to quit with it armed', async () => {
    const order: string[] = [];
    const restart = bind(updateRestart, {
      ...held({ kind: 'staged', release: RELEASE }),
      verify: async () => { order.push('verify'); },
      quit: (release) => { order.push(`quit ${release.version}`); },
    });
    await expect(restart.call({})).resolves.toEqual({ output: 'restarting into v2.45.0' });
    expect(order).toEqual(['verify', 'quit 2.45.0']);
  });

  it('does not ask to quit when the staged app is not the release, and says why', async () => {
    const ports = held({ kind: 'staged', release: RELEASE });
    const quit = vi.fn();
    const restart = bind(updateRestart, { ...ports, verify: async () => { throw new Error('the staged app does not carry v2.45.0'); }, quit });
    await expect(restart.call({})).rejects.toThrow();
    expect(quit).not.toHaveBeenCalled();
    expect(ports.state()).toMatchObject({ kind: 'staged', failure: 'Not installed: the staged app does not carry v2.45.0' });
  });

  it('refuses with nothing downloaded', async () => {
    const restart = bind(updateRestart, { ...held({ kind: 'available', release: RELEASE }), verify: vi.fn(), quit: vi.fn() });
    await expect(restart.call({})).resolves.toEqual({ refused: 'no update is downloaded to restart into' });
  });
});

describe('update.terminals', () => {
  it('replaces the terminals on another version, or says what went wrong', async () => {
    const replaced = bind(updateTerminals, { older: () => true, replace: async () => ({ outcome: 'replaced' as const }) });
    await expect(replaced.call({})).resolves.toEqual({ output: 'the terminals run this version now: Enter in a pane starts its shell again' });
    const noHost = bind(updateTerminals, { older: () => true, replace: async () => ({ outcome: 'no-host' as const }) });
    await expect(noHost.call({})).resolves.toEqual({ refused: 'no pane host came up after the replace: shells die with the app this run' });
    const survivor = { key: paneKey('/work', 2), pid: 1, file: 'zsh', args: [], cwd: '/work', cols: 80, rows: 24, foreground: 'zsh', screen: '' };
    const stuck = bind(updateTerminals, { older: () => true, replace: async () => ({ outcome: 'held-up' as const, survivors: [survivor] }) });
    await expect(stuck.call({})).resolves.toEqual({ refused: 'some terminals did not stop, so they still run the other version: 1 in /work' });
  });

  it('refuses, and replaces nothing, when the terminals run this version', async () => {
    const replace = vi.fn(async () => ({ outcome: 'replaced' as const }));
    await expect(bind(updateTerminals, { older: () => false, replace }).call({}))
      .resolves.toEqual({ refused: 'the terminals already run this version' });
    expect(replace).not.toHaveBeenCalled();
  });
});

describe('update.install', () => {
  function installing(armed: Release | null, swap: () => Promise<void> = async () => undefined) {
    let held = armed;
    const order: string[] = [];
    const ports = {
      armed: () => held,
      disarm: () => { held = null; },
      swap: vi.fn(async () => { order.push('swap'); await swap(); }),
      relaunch: vi.fn(() => { order.push('relaunch'); }),
      log: vi.fn(),
    };
    return { install: bind(updateInstall, ports), ports, order, armed: () => held };
  }

  it('runs nothing with no update armed', async () => {
    const { install, order } = installing(null);
    await expect(install.call({ quit: true })).resolves.toEqual({ refused: 'no update is waiting for this quit' });
    expect(order).toEqual([]);
  });

  it('forgets an armed update when the quit is cancelled, so the next quit is only a quit', async () => {
    const { install, order } = installing(RELEASE);
    await install.call({ quit: false });
    await expect(install.call({ quit: true })).resolves.toHaveProperty('refused');
    expect(order).toEqual([]);
  });

  it('swaps the armed update in, then relaunches', async () => {
    const { install, order, armed } = installing(RELEASE);
    await expect(install.call({ quit: true })).resolves.toEqual({ output: 'restarting into v2.45.0' });
    expect(order).toEqual(['swap', 'relaunch']);
    expect(armed()).toBeNull();
  });

  it('does not relaunch when the swap fails, and logs why', async () => {
    const { install, ports, order } = installing(RELEASE, async () => { throw new Error('EXDEV'); });
    await install.call({ quit: true });
    expect(order).toEqual(['swap']);
    expect(ports.log).toHaveBeenCalledWith({ level: 'warn', kind: 'app', message: 'update not installed: EXDEV' });
  });
});

describe('update.rebuilt', () => {
  it('restarts only once the install is another folder than the one the app started from', async () => {
    expect(installReplaced(7, 7)).toBe(false);
    // Between rebuild.sh's two renames nothing is there.
    expect(installReplaced(7, null)).toBe(false);
    expect(installReplaced(7, 8)).toBe(true);
    const restart = vi.fn();
    let now: number | null = 7;
    let restarting = false;
    const rebuilt = bind(updateRebuilt, { launched: 7, installed: () => now, restarting: () => restarting, restart });
    await expect(rebuilt.call({})).resolves.toEqual({ refused: 'no new build is installed: the install is still the one this app runs' });
    now = 8;
    await expect(rebuilt.call({})).resolves.toEqual({ output: 'restarting onto the build installed over this one' });
    expect(restart).toHaveBeenCalledTimes(1);
    // A second yes while the first restart's quit steps run would relaunch a second instance.
    restarting = true;
    await expect(rebuilt.call({})).resolves.toEqual({ refused: 'a restart is already under way' });
    expect(restart).toHaveBeenCalledTimes(1);
    const development = bind(updateRebuilt, { launched: null, installed: () => 8, restarting: () => false, restart });
    await expect(development.call({})).resolves.toEqual({ refused: 'a development run has no install to restart onto' });
  });

  // 2.78.0's install restarted the app under working agents by itself: only the restart request asks.
  it('restarts only on the restart request, and hands every other request on', async () => {
    const restart = vi.fn();
    const otherwise = vi.fn(() => Promise.resolve({ ok: true, output: 'listed' }));
    const answer = restartRequests(bind(updateRebuilt, { launched: 7, installed: () => 8, restarting: () => false, restart }), otherwise);
    await expect(answer({ directory: '/work', args: ['list'] })).resolves.toEqual({ ok: true, output: 'listed' });
    await expect(answer({ directory: '/work', args: [APP_RESTART_REQUEST, 'now'] })).resolves.toEqual({ ok: true, output: 'listed' });
    expect(restart).not.toHaveBeenCalled();
    await expect(answer({ directory: '/work', args: [APP_RESTART_REQUEST] })).resolves.toEqual({ ok: true, output: 'restarting onto the build installed over this one' });
    expect(restart).toHaveBeenCalledTimes(1);
  });
});
