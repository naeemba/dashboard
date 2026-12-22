import { describe, expect, it } from 'vitest';
import {
  LIVE_USE_STEP_MS, OUTCOME_KEPT, NOT_IN_DRAWER, UNSEEN_USE_MS, inMemory, parseSessionIndex, projectOf, removed, renamed, reportSummary, resumeChoice, sessionPage, stillRunning,
  withKind, withLive, withReport, withSession, withUse, type SessionIndex,
} from './session-index';

const ID = 'ccaaf965-c864-48db-8044-30bf27d93087';
const OTHER = '4a8480d2-4e1d-4dca-8cac-f7a8e29548a3';
const PROJECT = '/work/dashboard';

function started(index: SessionIndex, id: string, at: number): SessionIndex {
  return withSession(index, PROJECT, 'dashboard', { id, directory: PROJECT, card: null, at });
}

describe('withSession', () => {
  it('labels each new conversation after the project, counting up', () => {
    const index = started(started({}, ID, 1), OTHER, 2);
    expect(index[PROJECT].map((row) => row.label)).toEqual(['dashboard-1', 'dashboard-2']);
  });

  // /resume picks an old conversation, and the main session reports it again.
  it('uses an id it already has again instead of adding a second row', () => {
    const index = started(started({}, ID, 1), ID, 5);
    expect(index[PROJECT]).toHaveLength(1);
    expect(index[PROJECT][0]).toMatchObject({ startedAt: 1, lastUsedAt: 5 });
  });
});

describe('withKind', () => {
  it('records what a conversation last ran as, and hands the same index back when nothing changes', () => {
    const screen = withKind(started({}, ID, 1), ID, 'screen');
    expect(screen[PROJECT][0].kind).toBe('screen');
    expect(withKind(screen, ID, 'terminal')[PROJECT][0].kind).toBe('terminal');
    expect(withKind(screen, ID, 'screen')).toBe(screen);
    expect(withKind(screen, OTHER, 'terminal')).toBe(screen);
  });
});

describe('parseSessionIndex', () => {
  it('drops a row whose id is not a UUID, since a resume types it into a shell', () => {
    const good = started({}, ID, 1)[PROJECT][0];
    const parsed = parseSessionIndex({ [PROJECT]: [good, { ...good, id: `${ID}; rm -rf ~` }], '/x': 'no' });
    expect(parsed).toEqual({ [PROJECT]: [good] });
  });

  it('keeps a row with no kind, from before it was recorded, and drops one with a kind it does not know', () => {
    const good = started({}, ID, 1)[PROJECT][0];
    const screen = { ...good, kind: 'screen' };
    expect(parseSessionIndex({ [PROJECT]: [good, screen, { ...good, kind: 'window' }] })).toEqual({ [PROJECT]: [good, screen] });
  });

  it('reads anything that is not an object as empty', () => {
    expect(parseSessionIndex(null)).toEqual({});
    expect(parseSessionIndex([1])).toEqual({});
  });
});

describe('withLive', () => {
  it('marks a running session used once its last use is a step old, and hands the same index back otherwise', () => {
    const index = started({}, ID, 1);
    const later = 1 + LIVE_USE_STEP_MS;
    expect(withLive(index, [ID], later)[PROJECT][0].lastUsedAt).toBe(later);
    expect(withLive(index, [ID], later - 1)).toBe(index);
    expect(withLive(index, [OTHER], later)).toBe(index);
  });
});

describe('projectOf', () => {
  it('finds the project holding a conversation by its id alone', () => {
    const row = { id: 'abc', label: 'api-1', directory: '/api', card: null, startedAt: 1, lastUsedAt: 1 };
    const index: SessionIndex = { '/web': [], '/api': [row] };
    expect(projectOf(index, 'abc')).toBe('/api');
    expect(projectOf(index, 'gone')).toBeUndefined();
  });
});

describe('renamed', () => {
  it('trims the new name and refuses an empty one', () => {
    const index = started({}, ID, 1);
    const next = renamed(index, PROJECT, ID, '  drawer work ');
    expect(typeof next === 'string' ? next : next[PROJECT][0].label).toBe('drawer work');
    expect(renamed(index, PROJECT, ID, '   ')).toMatch(/needs a name/);
    expect(renamed(index, PROJECT, OTHER, 'x')).toMatch(/not in the drawer/);
  });
});

describe('sessionPage', () => {
  it('lists the most recently used first and says whether older ones are left', () => {
    const index = started(started(started({}, ID, 1), OTHER, 2), 'ffffffff-c864-48db-8044-30bf27d93087', 3);
    const page = sessionPage(index, PROJECT, 2);
    expect(page.rows.map((row) => row.label)).toEqual(['dashboard-3', 'dashboard-2']);
    expect(page.more).toBe(true);
    expect(sessionPage(index, PROJECT, 3).more).toBe(false);
    expect(sessionPage(index, '/elsewhere', 50)).toEqual({ rows: [], more: false });
  });
});

describe('resumeChoice', () => {
  const record = started({}, ID, 1)[PROJECT][0];
  const there = (): boolean => true;

  it('resumes a session that is not running and whose folder is there', () => {
    expect(resumeChoice(record, there, null)).toEqual({ record });
  });

  it('refuses one still running, one whose worktree is gone, and one it has no row for', () => {
    expect(resumeChoice(record, there, 'terminal 3')).toEqual({ refused: 'dashboard-1 is still running in terminal 3' });
    expect(resumeChoice(record, () => false, null)).toEqual({ refused: `dashboard-1 ran in ${PROJECT}, which is gone` });
    expect(resumeChoice(undefined, there, null)).toEqual({ refused: 'That session is not in this project any more' });
  });
});

describe('stillRunning', () => {
  it('names where a running conversation runs, by its label or without one, and passes one that is not', () => {
    expect(stillRunning('dashboard-1', 'terminal 3')).toBe('dashboard-1 is still running in terminal 3');
    expect(stillRunning(undefined, 'terminal 3')).toBe('That conversation is still running in terminal 3');
    expect(stillRunning('dashboard-1', null)).toBeNull();
  });
});

describe('Memory', () => {
  it('takes a row off the Sessions list into Memory, and a use since brings it back', () => {
    const index = started(started({}, ID, 1), OTHER, 2);
    const at = 2 + UNSEEN_USE_MS;
    const gone = removed(index, ID, at);
    if (typeof gone === 'string') throw new Error(gone);
    expect(sessionPage(gone, PROJECT, 50).rows.map((row) => row.id)).toEqual([OTHER]);
    expect(sessionPage(gone, PROJECT, 50, true).rows.map((row) => row.id)).toEqual([ID]);
    const back = withUse(gone, PROJECT, ID, at + 1);
    expect(inMemory(back[PROJECT][0])).toBe(false);
    expect(sessionPage(back, PROJECT, 50).rows).toHaveLength(2);
    expect(removed(index, 'nobody', at)).toBe(NOT_IN_DRAWER);
  });

  // The sweep that finds a resumed pane's Claude is up to half a minute behind it.
  it('refuses a session used under a minute ago, which may be running where no sweep has looked', () => {
    expect(removed(started({}, ID, 1), ID, UNSEEN_USE_MS)).toBe('dashboard-1 ran under a minute ago and may still be running');
  });

  it('brings a Memory row found running back to Sessions at the next sweep, however lately it was used', () => {
    const gone = removed(started({}, ID, 1), ID, 1 + UNSEEN_USE_MS) as SessionIndex;
    expect(inMemory(withLive(gone, [ID], 2 + UNSEEN_USE_MS)[PROJECT][0])).toBe(false);
  });

  // The labels count rows: a removed one still counts, so its label is never handed out again.
  it('keeps a removed row, so the next label is still a new one', () => {
    const gone = removed(started({}, ID, 1), ID, 1 + UNSEEN_USE_MS) as SessionIndex;
    expect(started(gone, OTHER, 3)[PROJECT].map((row) => row.label)).toEqual(['dashboard-1', 'dashboard-2']);
  });

  it('cuts a report down to its outcome and the pull request it names', () => {
    const report = 'Outcome: **the drawer has a Memory tool**\nPull request: #712, CI green\nCaveats: none';
    expect(reportSummary(report)).toEqual({ outcome: 'the drawer has a Memory tool', pullRequest: '#712', fromOutcome: true });
    expect(reportSummary('Fixed it.\nSee https://github.com/o/r/pull/9 for more')).toEqual({ outcome: 'Fixed it.', pullRequest: 'https://github.com/o/r/pull/9', fromOutcome: false });
    expect(reportSummary('x'.repeat(500)).outcome).toHaveLength(OUTCOME_KEPT);
    expect(reportSummary('Stopped: nothing to do')).toEqual({ outcome: 'Stopped: nothing to do', fromOutcome: false });
    // Cut by characters, never inside one an emoji takes two code units for.
    expect([...reportSummary('😀'.repeat(300)).outcome]).toHaveLength(OUTCOME_KEPT);
  });

  // The pull request an outcome rebased onto is not the report's own.
  it('takes the pull request from its own line before any other link', () => {
    const rebased = 'Outcome: rebased onto https://github.com/o/r/pull/699\nPull request: #705, CI green';
    expect(reportSummary(rebased).pullRequest).toBe('#705');
    expect(reportSummary('Outcome: see https://github.com/o/r/pull/699\nPull request: none').pullRequest).toBeUndefined();
  });

  it('writes the report on its row, and hands the same index back when nothing changed', () => {
    const index = started({}, ID, 1);
    const reported = withReport(index, ID, { outcome: 'done', fromOutcome: false });
    expect(reported[PROJECT][0].report).toEqual({ outcome: 'done', fromOutcome: false });
    expect(withReport(reported, ID, { outcome: 'done', fromOutcome: false })).toBe(reported);
    expect(withReport(index, OTHER, { outcome: 'done', fromOutcome: false })).toBe(index);
  });

  // Main asks a worker whether CI passed after it reported: the answer is not its report.
  it('keeps a report through a later reply, and its pull request through one naming none', () => {
    const reported = withReport(started({}, ID, 1), ID, reportSummary('Outcome: the Memory tool\nPull request: #712'));
    expect(withReport(reported, ID, reportSummary('Yes, green.'))).toBe(reported);
    const again = withReport(reported, ID, reportSummary('Outcome: CI fixed'));
    expect(again[PROJECT][0].report).toEqual({ outcome: 'CI fixed', pullRequest: '#712', fromOutcome: true });
  });

  it('reads both fields back, and drops a bad one without dropping its row', () => {
    const row = { ...started({}, ID, 1)[PROJECT][0], removedAt: 4, report: { outcome: 'done', pullRequest: '#1', fromOutcome: true } };
    expect(parseSessionIndex({ [PROJECT]: [row] })).toEqual({ [PROJECT]: [row] });
    const plain = started({}, ID, 1)[PROJECT][0];
    expect(parseSessionIndex({ [PROJECT]: [{ ...plain, removedAt: 'soon', report: { outcome: 7 } }] })).toEqual({ [PROJECT]: [plain] });
  });
});
