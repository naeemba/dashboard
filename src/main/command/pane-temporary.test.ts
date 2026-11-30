import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { paneKey } from '../panes/pane-host-protocol';
import { temporaryFolder } from '../testing/temporary-folder';
import { temporaryEnvironment, temporaryFolders, temporaryRoot } from './pane-temporary';

// Removal finishes in the background, so a test waits for the folder to go.
const gone = (folder: string) => vi.waitFor(() => { expect(existsSync(folder)).toBe(false); });

describe('temporaryRoot', () => {
  it('is the cache home\'s, one per userData, and none on Windows', () => {
    const under = (folder: string) => (root: string | null) => root?.startsWith(path.join(folder, 'dashboard', 'tmp') + path.sep);
    expect(under('/cache')(temporaryRoot('linux', { XDG_CACHE_HOME: '/cache' }, '/home/ann', '/data'))).toBe(true);
    expect(path.basename(temporaryRoot('linux', {}, '/home/ann', '/data') ?? '')).toMatch(/^[0-9a-f]{8}$/);
    expect(under(path.join('/home/ann', '.cache'))(temporaryRoot('linux', { XDG_CACHE_HOME: '' }, '/home/ann', '/data'))).toBe(true);
    expect(under(path.join('/Users/ann', 'Library', 'Caches'))(temporaryRoot('darwin', {}, '/Users/ann', '/data'))).toBe(true);
    expect(temporaryRoot('linux', {}, '/home/ann', '/data')).not.toEqual(temporaryRoot('linux', {}, '/home/ann', '/other'));
    expect(temporaryRoot('win32', {}, 'C:\\Users\\ann', 'C:\\data')).toBeNull();
  });
});

describe('temporaryEnvironment', () => {
  it('points every variable a tool reads at the folder, and none without one', () => {
    expect(temporaryEnvironment('/t/a')).toEqual({ TMPDIR: '/t/a', TMP: '/t/a', TEMP: '/t/a' });
    expect(temporaryEnvironment(null)).toEqual({});
  });
});

describe('temporaryFolders', () => {
  it('makes a private folder per pane, the same one each time it is taken', () => {
    const folders = temporaryFolders(path.join(temporaryFolder('pane-temporary-'), 'root'));
    const folder = folders.take(paneKey('/work/app', 2)) ?? '';
    expect(statSync(folder).isDirectory()).toBe(true);
    if (process.platform !== 'win32') expect(statSync(folder).mode & 0o777).toBe(0o700);
    expect(folders.take(paneKey('/work/app', 2))).toBe(folder);
    expect(folders.take(paneKey('/work/app', 3))).not.toBe(folder);
  });

  it('removes a pane\'s folder at its release, and a project\'s at its close, leaving the rest', async () => {
    const folders = temporaryFolders(temporaryFolder('pane-temporary-'));
    const two = folders.take(paneKey('/work/app', 2)) ?? '';
    const main = folders.take(paneKey('/work/app', 0)) ?? '';
    const other = folders.take(paneKey('/work/web', 2)) ?? '';
    folders.release(paneKey('/work/app', 2));
    await gone(two);
    // Taken again at once, the pane gets a fresh folder the earlier removal does not reach.
    const again = folders.take(paneKey('/work/app', 2)) ?? '';
    folders.releaseProject('/work/app');
    await gone(main);
    await gone(again);
    expect(existsSync(other)).toBe(true);
  });

  it('prunes what no live pane holds and none took this run, leftovers of a removal included', async () => {
    const root = temporaryFolder('pane-temporary-');
    const before = temporaryFolders(root);
    const live = before.take(paneKey('/work/app', 1)) ?? '';
    const dead = before.take(paneKey('/work/app', 2)) ?? '';
    mkdirSync(path.join(root, '.gone-left'));
    const after = temporaryFolders(root);
    const taken = after.take(paneKey('/work/web', 1)) ?? '';
    after.prune([paneKey('/work/app', 1)]);
    await gone(dead);
    await gone(path.join(root, '.gone-left'));
    expect(existsSync(live) && existsSync(taken)).toBe(true);
    await vi.waitFor(() => { expect(readdirSync(root).sort()).toEqual([path.basename(live), path.basename(taken)].sort()); });
  });

  it('lets go of a folder never taken, or already gone, without a word', () => {
    const folders = temporaryFolders(temporaryFolder('pane-temporary-'));
    expect(() => { folders.release(paneKey('/work/app', 4)); }).not.toThrow();
  });

  it('takes nothing where the root cannot be made, so the process keeps its own', () => {
    const file = path.join(temporaryFolder('pane-temporary-'), 'file');
    writeFileSync(file, '');
    expect(temporaryFolders(path.join(file, 'root')).take(paneKey('/work/app', 2))).toBeNull();
  });

  it('takes nothing and removes nothing without a root', () => {
    const folders = temporaryFolders(null);
    expect(folders.take(paneKey('/work/app', 2))).toBeNull();
    expect(() => { folders.release(paneKey('/work/app', 2)); folders.releaseProject('/work/app'); folders.prune([]); }).not.toThrow();
  });
});
