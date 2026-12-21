import { describe, expect, it } from 'vitest';
import { dismissClears, ERROR_LIFETIME_MS, messageLifetime, NOTICE_LIFETIME_MS, raisesErrorBanner, writeStatus, type StatusBar } from './status-message';
import { FAILURE_REPEAT_WINDOW_MS } from '../../shared/app/log-entry';

describe('messageLifetime', () => {
  it('keeps an error longer than a notice', () => {
    expect(messageLifetime('notice', 'Saved')).toBe(NOTICE_LIFETIME_MS);
    expect(messageLifetime('error', 'Board not saved: EACCES')).toBe(ERROR_LIFETIME_MS);
  });
  it('gives a long sentence the time it takes to read', () => {
    expect(messageLifetime('notice', 'x'.repeat(400))).toBeGreaterThan(NOTICE_LIFETIME_MS);
  });
});

describe('raisesErrorBanner', () => {
  it('raises one while the window is away, once per sentence until it has been quiet a minute', () => {
    const raised = new Map<string, number>();
    expect(raisesErrorBanner(raised, 'Board not saved: EACCES', 0, false, true)).toBe(true);
    expect(raisesErrorBanner(raised, 'Board not saved: EACCES', 5000, false, true)).toBe(false);
    expect(raisesErrorBanner(raised, 'Notes not saved: EIO', 5000, false, true)).toBe(true);
    expect(raisesErrorBanner(raised, 'Board not saved: EACCES', FAILURE_REPEAT_WINDOW_MS + 5000, false, true)).toBe(true);
  });
  it('raises none with the window in front, the setting off, or a clear', () => {
    const raised = new Map<string, number>();
    expect(raisesErrorBanner(raised, 'Board not saved: EACCES', 0, true, true)).toBe(false);
    expect(raisesErrorBanner(raised, 'Board not saved: EACCES', 0, false, false)).toBe(false);
    expect(raisesErrorBanner(raised, '', 0, false, true)).toBe(false);
    // Neither was counted, so the first time it is due it is raised.
    expect(raisesErrorBanner(raised, 'Board not saved: EACCES', 1, false, true)).toBe(true);
  });
});

describe('dismissClears', () => {
  it('clears a line on a click or Escape unless it is held', () => {
    expect(dismissClears({ owner: 'update', message: 'Saved', held: false })).toBe(true);
    expect(dismissClears({ owner: 'update', message: 'Downloading…', held: true })).toBe(false);
  });
});

describe('writeStatus', () => {
  const downloading = { owner: 'update', message: 'Downloading Dashboard v2.81.0…', held: true };
  const failed = { owner: 'jobs', message: 'Job failed', held: false };
  const clear = (owner: string) => ({ owner, message: '', held: false });
  const empty: StatusBar = { shown: null, held: null };

  it('shows the held line again once a newer message clears', () => {
    const covered = writeStatus(writeStatus(empty, downloading), failed);
    expect(covered.shown).toBe(failed);
    expect(writeStatus(covered, clear('jobs')).shown).toBe(downloading);
  });
  it('drops the held line when its owner clears or replaces it, under a newer message too', () => {
    const covered = writeStatus(writeStatus(empty, downloading), failed);
    const dropped = writeStatus(covered, clear('update'));
    expect(dropped).toEqual({ shown: failed, held: null });
    expect(writeStatus(dropped, clear('jobs')).shown).toBeNull();
    const ready = { owner: 'update', message: 'Dashboard v2.81.0 is ready', held: false };
    expect(writeStatus(writeStatus(empty, downloading), ready)).toEqual({ shown: ready, held: null });
  });
  it('leaves the bar alone when someone else clears it', () => {
    const shown = writeStatus(empty, failed);
    expect(writeStatus(shown, clear('board'))).toEqual(shown);
    expect(writeStatus(shown, clear('jobs')).shown).toBeNull();
  });
});
