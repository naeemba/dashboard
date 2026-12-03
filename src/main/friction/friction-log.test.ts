import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { FRICTION_FILE, FRICTION_FILE_LIMIT } from '../../shared/friction/friction-entry';
import { temporaryFolder } from '../testing/temporary-folder';
import { paneContext, readFriction, recordFriction } from './friction-log';

const WHEN = new Date('2026-12-03T10:00:00.000Z');

describe('the friction log', () => {
  it('names the card of the worktree an entry came from, and reads every entry back oldest first', () => {
    const userData = temporaryFolder('friction-');
    writeFileSync(path.join(userData, 'worktrees.json'), JSON.stringify({ entries: [{
      cardId: 'c1', title: 'Fix it', projectPath: '/p', branch: 'fix-it', worktreePath: '/p.worktrees/fix-it', pane: 2, startedAt: '2026-12-03T09:00:00Z', reviewing: false,
    }] }));
    expect(recordFriction(userData, { kind: 'board', text: 'refused', folder: '/p.worktrees/fix-it/src', project: '/p.worktrees/fix-it/src', pane: '1:2' }, WHEN)).toBe(true);
    recordFriction(userData, { kind: 'feedback', level: 'info', text: 'a wish', folder: '/elsewhere' }, WHEN);
    expect(readFriction(userData)).toEqual([
      {
        time: WHEN.toISOString(), card: 'c1', cardTitle: 'Fix it', branch: 'fix-it', project: '/p',
        kind: 'board', level: 'warn', text: 'refused', folder: '/p.worktrees/fix-it/src', pane: '1:2',
      },
      { time: WHEN.toISOString(), kind: 'feedback', level: 'info', text: 'a wish', folder: '/elsewhere' },
    ]);
  });

  it('turns the file over past its limit and keeps reading both, a broken line costing only itself', () => {
    const userData = temporaryFolder('friction-');
    writeFileSync(path.join(userData, FRICTION_FILE), `${'x'.repeat(FRICTION_FILE_LIMIT)}\n{"half":`);
    recordFriction(userData, { kind: 'feedback', level: 'info', text: 'after' }, WHEN);
    expect(readFileSync(path.join(userData, `${FRICTION_FILE}.1`), 'utf8')).toContain('{"half":');
    expect(readFriction(userData).map((entry) => entry.text)).toEqual(['after']);
  });

  it('answers false rather than throwing when the folder cannot be written', () => {
    expect(recordFriction(path.join(temporaryFolder('friction-'), 'missing', 'folder'), { kind: 'feedback', level: 'info', text: 'x' }, WHEN)).toBe(false);
  });

  it('reads where a pane call is from its environment, and only the folder outside one', () => {
    expect(paneContext({ DASHBOARD_PANE: '2:3', DASHBOARD_PANE_PROJECT: '/p', CLAUDE_CODE_SESSION_ID: 's9' }, '/p/src'))
      .toEqual({ folder: '/p/src', project: '/p', pane: '2:3', session: 's9' });
    expect(paneContext({}, '/q', 'hook-session')).toEqual({ folder: '/q', project: '/q', session: 'hook-session' });
  });
});

describe('a half line', () => {
  it('is ended before the next entry, so it costs only itself', () => {
    const userData = temporaryFolder('friction-');
    writeFileSync(path.join(userData, FRICTION_FILE), '{"half":');
    recordFriction(userData, { kind: 'job-failed', text: 'lost' }, WHEN);
    expect(readFriction(userData)).toEqual([{ time: WHEN.toISOString(), kind: 'job-failed', level: 'error', text: 'lost' }]);
  });
});
