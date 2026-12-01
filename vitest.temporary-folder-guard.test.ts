import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import setup, { runParent } from './vitest.temporary-folder-guard';

// Runs the guard for real: setup() points the variables at a new folder (inside the run's own folder on
// Windows, or in /var/tmp elsewhere, where the run guard does not see it). Each case puts the variables back and removes that
// folder afterwards, whether its assertions passed or not.
const names = ['TMPDIR', 'TEMP', 'TMP'] as const;
let saved: Record<string, string | undefined> = {};
let folder = '';
beforeEach(() => { saved = Object.fromEntries(names.map((name) => [name, process.env[name]])); });
afterEach(() => {
  if (folder) rmSync(folder, { recursive: true, force: true });
  folder = '';
  for (const name of names) {
    if (saved[name] === undefined) delete process.env[name];
    else process.env[name] = saved[name];
  }
});

describe('temporary folder guard', () => {
  it('points every temporary variable at one new folder, fails naming a leak, and removes the folder anyway', () => {
    const teardown = setup();
    folder = process.env.TMPDIR ?? '';
    expect(names.map((name) => process.env[name])).toEqual([folder, folder, folder]);
    expect(folder).not.toBe(saved.TMPDIR);
    const leak = mkdtempSync(join(tmpdir(), 'leak-'));
    expect(dirname(leak)).toBe(folder);
    expect(teardown).toThrow('leak- ×1');
    expect(existsSync(folder)).toBe(false);
  });

  it('tears down a clean folder without failing', () => {
    const teardown = setup();
    folder = process.env.TMPDIR ?? '';
    expect(teardown).not.toThrow();
    expect(existsSync(folder)).toBe(false);
  });

  // An interrupted run skips the teardown, so the folder goes on exit; a teardown that did run drops that listener.
  it('removes the folder on exit if the teardown never runs, and the teardown drops that listener', () => {
    const before = process.listeners('exit');
    const teardown = setup();
    folder = process.env.TMPDIR ?? '';
    const added = process.listeners('exit').filter((listener) => !before.includes(listener));
    expect(added).toHaveLength(1);
    teardown();
    expect(process.listeners('exit')).toEqual(before);
    mkdirSync(folder);
    added[0](0);
    expect(existsSync(folder)).toBe(false);
  });

  // The longest socket path the suite builds: session-socket.test.ts's, in a temporaryFolder() of its own.
  it('keeps the suite’s longest socket under the sun_path limit, however long the inherited temporary folder', () => {
    const paneFolder = '/home/a-rather-long-user-name/.cache/dashboard/tmp/cabe51f6/a187cb640e-1234';
    const longest = (platform: NodeJS.Platform) => join(runParent(platform, paneFolder), 'vitest-XXXXXX', 'socket-test-XXXXXX', 'dashboard-XXXXXX', 'session.sock');
    expect(longest('linux').length).toBeLessThan(108);
    expect(longest('darwin').length).toBeLessThan(104);
  });
});
