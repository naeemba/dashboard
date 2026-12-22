import { randomUUID } from 'node:crypto';
import { existsSync, rmSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { LIVE_USE_STEP_MS } from './session-index';
import { sessionIndexStore } from './session-index-store';
import { temporaryFolder } from '../testing/temporary-folder';

function temporaryFile(): string {
  const directory = temporaryFolder('session-index-');
  return path.join(directory, 'session-index.json');
}

const project = '/code/api';
const placement = (byPane: [string, string][], takenAt: number) => ({
  byPane: new Map(byPane.map(([pane, session]) => [pane, { session, directory: project }])),
  takenAt,
});

describe('sessionIndexStore', () => {
  it('records a launch and what it runs as before handing out its id, and reads both back from disk', () => {
    const file = temporaryFile();
    const store = sessionIndexStore(file);
    const id = store.launched(project, '/code/api.worktrees/card', 'card-1', 'screen');
    expect(sessionIndexStore(file).find(project, id)).toMatchObject({ id, directory: '/code/api.worktrees/card', card: 'card-1', kind: 'screen' });
    store.ranAs(id, 'terminal');
    expect(sessionIndexStore(file).find(project, id)?.kind).toBe('terminal');
  });

  // A resume after a restart starts the worker on the model it was started on.
  it('keeps what a worker was started on, and answers none for one started on the defaults or unknown', () => {
    const file = temporaryFile();
    const store = sessionIndexStore(file);
    const chosen = store.launched(project, project, null, 'terminal', { model: 'opus', effort: 'high', mode: null });
    const plain = store.launched(project, project, null, 'terminal');
    const back = sessionIndexStore(file);
    expect(back.choiceOf(chosen)).toEqual({ model: 'opus', effort: 'high', mode: null });
    expect(back.choiceOf(plain)).toEqual({ model: null, effort: null, mode: null });
    expect(back.find(project, plain)).not.toHaveProperty('choice');
    expect(back.choiceOf('nobody')).toEqual({ model: null, effort: null, mode: null });
  });

  it('names the pane a session runs in, and forgets it once a sweep no longer finds it', () => {
    const store = sessionIndexStore(temporaryFile());
    const id = store.launched(project, project, null, 'terminal');
    store.placed(placement([['0:3', id]], Date.now()));
    expect(store.runningIn(id)).toBe('terminal 4');
    expect(store.paneOf(id)).toBe('0:3');
    store.placed(placement([], Date.now()));
    expect(store.runningIn(id)).toBeNull();
    expect(store.paneOf(id)).toBeNull();
  });

  // A worker screen's Claude is the app's child, which no sweep places; unnamed, the drawer would
  // resume it in a second pane beside the screen still running it.
  it('names the pane of a worker screen running the conversation', () => {
    const store = sessionIndexStore(temporaryFile(), (id) => (id === 'live' ? '0:3' : undefined));
    expect(store.runningIn('live')).toBe('terminal 4');
    expect(store.inPane('live')).toBe('terminal 4');
    expect(store.paneOf('live')).toBe('0:3');
    expect(store.runningIn('other')).toBeNull();
  });

  it('names the Claude screen before a pane, and drops it when main reports no conversation', () => {
    const store = sessionIndexStore(temporaryFile());
    const id = randomUUID();
    store.mainIs(project, id);
    store.placed(placement([['0:3', id]], Date.now()));
    expect(store.runningIn(id)).toBe('the Claude screen');
    expect(store.onClaudeScreen(id)).toBe(true);
    store.mainIs(project, undefined);
    expect(store.onClaudeScreen(id)).toBe(false);
    expect(store.runningIn(id)).toBe('terminal 4');
  });

  it("names the Claude screen for the conversation main will resume, before anything runs", () => {
    const store = sessionIndexStore(temporaryFile());
    const id = store.launched(project, project, null, 'terminal');
    store.mainRemembers(project, id);
    expect(store.runningIn(id)).toBe('the Claude screen');
    store.mainRemembers(project, undefined);
    expect(store.runningIn(id)).toBeNull();
  });

  it("does not move main's row again when an init names it", () => {
    const file = temporaryFile();
    const store = sessionIndexStore(file);
    const id = randomUUID();
    store.mainIs(project, id);
    rmSync(file);
    store.mainIs(project, undefined);
    store.mainIs(project, id);
    expect(existsSync(file)).toBe(false);
  });

  it("records main's conversation as a row of the project", () => {
    const store = sessionIndexStore(temporaryFile());
    const id = randomUUID();
    store.mainIs(project, id);
    expect(store.find(project, id)).toMatchObject({ id, directory: project, card: null });
  });

  it('skips the write when a sweep moves no row', () => {
    const file = temporaryFile();
    const store = sessionIndexStore(file);
    const id = store.launched(project, project, null, 'terminal');
    rmSync(file);
    store.placed(placement([['0:3', id]], Date.now() + LIVE_USE_STEP_MS - 1000));
    expect(existsSync(file)).toBe(false);
    store.placed(placement([['0:3', id]], Date.now() + LIVE_USE_STEP_MS + 1000));
    expect(existsSync(file)).toBe(true);
  });

  it('takes a row into Memory, and keeps a report on the row the transcript or the pane names', () => {
    const file = temporaryFile();
    const store = sessionIndexStore(file);
    const named = store.launched(project, project, null, 'terminal');
    const placed = store.launched(project, project, null, 'terminal');
    store.reported('2:1', 'Outcome: shipped\nPull request: #3', `/home/.claude/projects/x/${named}.jsonl`);
    store.placed(placement([['2:2', placed]], Date.now()));
    store.reported('2:2', 'Outcome: fixed', undefined);
    const back = sessionIndexStore(file);
    expect(back.row(named)?.report).toMatchObject({ outcome: 'shipped', pullRequest: '#3' });
    expect(back.row(placed)?.report).toMatchObject({ outcome: 'fixed' });
    // A /clear's new conversation has no row: its report is dropped, never put on the pane's old one.
    store.reported('2:2', 'Outcome: other', '/home/.claude/projects/x/unknown.jsonl');
    expect(store.row(placed)?.report).toMatchObject({ outcome: 'fixed' });
    vi.useFakeTimers({ now: Date.now() + 2 * 60_000 });
    expect(store.remove(named)).toBeNull();
    vi.useRealTimers();
    expect(sessionIndexStore(file).page(project, 50, true).rows.map((row) => row.id)).toEqual([named]);
    expect(store.remove('nobody')).toBe('That session is not in the drawer any more');
  });
});
