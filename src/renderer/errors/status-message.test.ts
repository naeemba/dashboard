import { describe, expect, it } from 'vitest';
import { dismissClears, ERROR_LIFETIME_MS, messageLifetime, NOTICE_LIFETIME_MS, onStatusLine, raisesErrorBanner, writeStatus, type StatusBar, type StatusLine } from './status-message';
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

describe('onStatusLine', () => {
  it('joins the lines of a reason, without its blank ones', () => {
    expect(onStatusLine('Nothing is started.\n\n  level must be one of\nCorrect it\n')).toBe('Nothing is started. · level must be one of · Correct it');
    expect(onStatusLine('')).toBe('');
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
    expect(dismissClears({ owner: 'update', message: 'Saved', held: false, kind: 'notice' })).toBe(true);
    expect(dismissClears({ owner: 'update', message: 'Downloading…', held: true, kind: null })).toBe(false);
  });
});

describe('writeStatus', () => {
  const downloading: StatusLine = { owner: 'update', message: 'Downloading Dashboard v2.81.0…', held: true, kind: null };
  const failed: StatusLine = { owner: 'jobs', message: 'Job failed', held: false, kind: 'error' };
  const out: StatusLine = { owner: 'update', message: 'Dashboard v2.81.0 is out', held: false, kind: null };
  const clear = (owner: string): StatusLine => ({ owner, message: '', held: false, kind: null });
  const empty: StatusBar = { shown: null, held: null };

  it('shows the held line again once a newer message clears', () => {
    const covered = writeStatus(writeStatus(empty, downloading), failed);
    expect(covered.shown).toBe(failed);
    expect(writeStatus(covered, clear('jobs')).shown).toBe(downloading);
  });
  it('leaves a newer message up while the held line under it moves on', () => {
    const covered = writeStatus(writeStatus(empty, downloading), failed);
    const further: StatusLine = { ...downloading, message: 'Downloading Dashboard v2.81.0… 20 MB of 300 MB' };
    const after = writeStatus(covered, further);
    expect(after).toEqual({ shown: failed, held: further });
    expect(writeStatus(after, clear('jobs')).shown).toBe(further);
    expect(writeStatus(writeStatus(empty, downloading), further).shown).toBe(further);
  });
  it('drops the held line when its owner clears or replaces it, under a newer message too', () => {
    const covered = writeStatus(writeStatus(empty, downloading), failed);
    const dropped = writeStatus(covered, clear('update'));
    expect(dropped).toEqual({ shown: failed, held: null });
    expect(writeStatus(dropped, clear('jobs')).shown).toBeNull();
    const ready: StatusLine = { ...out, message: 'Dashboard v2.81.0 is ready' };
    expect(writeStatus(writeStatus(empty, downloading), ready)).toEqual({ shown: ready, held: null });
  });
  it('leaves the bar alone when someone else clears it', () => {
    const shown = writeStatus(empty, failed);
    expect(writeStatus(shown, clear('board'))).toEqual(shown);
    expect(writeStatus(shown, clear('jobs')).shown).toBeNull();
  });
  it('keeps an error until it goes, then shows the line that says how things stand, once', () => {
    const waiting = writeStatus(writeStatus(empty, failed), out);
    expect(waiting.shown).toBe(failed);
    const after = writeStatus(waiting, clear('jobs'));
    expect(after.shown).toBe(out);
    expect(writeStatus(after, clear('update'))).toEqual(empty);
    expect(writeStatus(waiting, clear('update'))).toEqual({ shown: failed, held: null });
  });
  it('lets such a line cover a notice, and never push out work under way', () => {
    const saved: StatusLine = { owner: 'board', message: 'Saved', held: false, kind: 'notice' };
    expect(writeStatus(writeStatus(empty, saved), out).shown).toBe(out);
    const covered = writeStatus(writeStatus(empty, downloading), failed);
    expect(writeStatus(covered, { ...out, owner: 'budget' })).toEqual(covered);
  });
});
