import { describe, expect, it } from 'vitest';
import { enterAsks, onlyProgress, TERMINALS_CONFIRM, updateFooter, updateNotice, updateNoticeHeld, updateRows, updateTitle, type Release } from './update';

const RELEASE: Release = { version: '2.45.0', notes: [], url: '', assets: [] };

describe('the update notice and dialog', () => {
  it('offers what can be done from each state', () => {
    expect(updateRows({ kind: 'none' })).toEqual([]);
    expect(updateRows({ kind: 'available', release: RELEASE })).toEqual(['update', 'whats-new']);
    expect(updateRows({ kind: 'downloading', release: RELEASE })).toEqual(['whats-new']);
    expect(updateRows({ kind: 'staged', release: RELEASE })).toEqual(['restart', 'whats-new']);
  });

  it('offers to replace the terminals while they run on another version, after any release rows', () => {
    expect(updateRows({ kind: 'none', olderTerminals: true })).toEqual(['terminals']);
    expect(updateRows({ kind: 'staged', release: RELEASE, olderTerminals: true })).toEqual(['restart', 'whats-new', 'terminals']);
    expect(updateNotice({ kind: 'none', olderTerminals: true }, 'Ctrl+Shift+G')).toBe('Terminals run on another version, and new ones may fail · Ctrl+Shift+G to replace them');
    expect(updateNotice({ kind: 'none', olderTerminals: false }, 'Ctrl+Shift+G')).toBe('');
  });

  it('asks on the first Enter on the terminals row, and does it on the second while the question is said', () => {
    expect(enterAsks('terminals', '')).toBe(true);
    expect(enterAsks('terminals', TERMINALS_CONFIRM)).toBe(false);
    expect(enterAsks('terminals', 'Dashboard v2.45.0 is the newest release')).toBe(true);
    expect(enterAsks('update', '')).toBe(false);
  });

  it('says a release ahead of the terminals, which the dialog still offers', () => {
    expect(updateNotice({ kind: 'available', release: RELEASE, olderTerminals: true }, 'Ctrl+Shift+G')).toBe('Dashboard v2.45.0 is out · Ctrl+Shift+G to update');
    expect(updateNotice({ kind: 'staged', release: RELEASE, olderTerminals: true }, 'Ctrl+Shift+G')).toBe('Dashboard v2.45.0 is ready · Ctrl+Shift+G to restart into it');
  });

  it('says the release on the status bar while there is something to do or to wait for', () => {
    expect(updateNotice({ kind: 'available', release: RELEASE }, 'Ctrl+Shift+U')).toBe('Dashboard v2.45.0 is out · Ctrl+Shift+U to update');
    expect(updateNotice({ kind: 'staged', release: RELEASE }, 'Ctrl+Shift+U')).toBe('Dashboard v2.45.0 is ready · Ctrl+Shift+U to restart into it');
    expect(updateNotice({ kind: 'downloading', release: RELEASE }, 'Ctrl+Shift+U')).toBe('Downloading Dashboard v2.45.0… · quitting now stops it');
  });

  it('says how far a download is, and that a quit only pauses it', () => {
    const progress = { received: 96 * 1024 * 1024, total: 300 * 1024 * 1024 };
    expect(updateNotice({ kind: 'downloading', release: RELEASE, progress }, 'Ctrl+Shift+U')).toBe('Downloading Dashboard v2.45.0… 96 MB of 300 MB · quitting pauses it');
  });

  it('tells a download that only moved on from a change the dialog redraws for', () => {
    const started = { kind: 'downloading', release: RELEASE } as const;
    const moved = { ...started, progress: { received: 1, total: 2 } };
    expect(onlyProgress(started, moved)).toBe(true);
    expect(onlyProgress({ kind: 'available', release: RELEASE }, started)).toBe(false);
    expect(onlyProgress(moved, { kind: 'staged', release: RELEASE })).toBe(false);
    expect(onlyProgress(started, { ...moved, olderTerminals: true })).toBe(false);
  });

  it('holds only the downloading line against a click or Escape', () => {
    expect(updateNoticeHeld({ kind: 'downloading', release: RELEASE })).toBe(true);
    expect(updateNoticeHeld({ kind: 'available', release: RELEASE })).toBe(false);
    expect(updateNoticeHeld({ kind: 'staged', release: RELEASE })).toBe(false);
    expect(updateNoticeHeld({ kind: 'none', olderTerminals: true })).toBe(false);
  });

  it('names the running version without its commit, and calls it the newest only once the check said so', () => {
    expect(updateTitle({ kind: 'none' }, '2.44.0+acf504ceef1b', true)).toBe('Dashboard v2.44.0 is the newest release');
    expect(updateTitle({ kind: 'none' }, '2.44.0+acf504ceef1b', false)).toBe('Dashboard v2.44.0');
  });

  it('ends each footer line with a full stop', () => {
    expect(updateFooter(['v2.45.0 has no download for linux arm64; install it by hand', '', 'Escape closes.']))
      .toBe('v2.45.0 has no download for linux arm64; install it by hand. Escape closes.');
    expect(updateFooter(['Checking GitHub for a newer release…', 'Escape closes.'])).toBe('Checking GitHub for a newer release… Escape closes.');
  });
});
