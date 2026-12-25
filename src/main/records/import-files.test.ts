import { readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { parseSession } from '../app/session';
import { copyAsKilled } from '../testing/kept-state';
import { temporaryFolder } from '../testing/temporary-folder';
import { readSavedTabs } from '../browser/tab-memory';
import { savedContext } from '../chat/idle-compaction';
import { loadCounts } from '../usage/usage-counts';
import { savedScreens } from '../workers/screen-workers';
import { parseSessionIndex } from '../workers/session-index';
import { parseQueue } from '../workers/pane-queue-store';
import { importOldFiles } from './import-files';
import { openRecords } from './open-records';
import { keptState } from './state';

// 2.86's files, each in the shape that build writes it.
const SESSION = 'ccaaf965-c864-48db-8044-30bf27d93087';
const CHOICE = { model: null, effort: null, mode: null };
const FILES: Record<string, unknown> = {
  'session.json': {
    pages: [{
      path: '/work/api', mode: 'board', focused: 1, names: [null, 'server'],
      layout: { split: 0.5, order: [1], weights: [1, null] }, files: { tabs: [], active: 0, closed: [] },
      claude: [null, { session: SESSION, directory: '/work/api', dispatched: true, dispatcher: '/work/api', name: 'fix it' }],
    }, { path: '/work/web', mode: 'terminals', focused: 0, names: [], layout: null, files: null, claude: [] }],
    activeIndex: 1, manager: [null],
  },
  'pane-queue.json': {
    next: 7,
    entries: [{
      id: 'q5', dispatcherPath: '/work/api', projectPath: '/work/api', cardId: 'a1', after: null, returnTo: { from: 'Todo', into: 'Ship' },
      queuedAt: '2026-12-24T12:00:00.000Z', work: { kind: 'ship', title: 'Fix it', choice: CHOICE },
    }, {
      id: 'q6', dispatcherPath: '/work/web', projectPath: '/work/api', cardId: null, after: 'a1', returnTo: null, queuedAt: '2026-12-24T12:01:00.000Z',
      work: { kind: 'run', project: 'api', prompt: 'then this', card: null, worktree: true, folder: null, as: 'screen', choice: { model: 'opus', effort: null, mode: null } },
    }],
  },
  'chat-sessions.json': { '/work/api': SESSION, '/home/me/.dashboard': '1f0d9b4e-5a43-4b0f-9b53-1c2d3e4f5a6b' },
  'main-contexts.json': { '/work/api': { tokens: 84_213, cache: { at: 1_798_100_000_000, tier: '1h' }, conversation: SESSION } },
  'screen-workers.json': [{
    projectPath: '/work/api', index: 2, directory: '/work/api.worktrees/fix-it', session: SESSION, name: 'api-terminal-3',
    dispatcherPath: '/work/api', cardId: 'a1', started: true, choice: CHOICE, taskName: 'fix it',
  }],
  'session-index.json': {
    '/work/api': [{ id: SESSION, label: 'api-1', directory: '/work/api', card: null, kind: 'screen', startedAt: 1_798_000_000_000, lastUsedAt: 1_798_100_000_000 }],
  },
  'project-names.json': { '/work/api': 'api', '/clients/api': 'api-2', '/home/me/.dashboard': 'manager' },
  'browser-tabs.json': { '/work/api': { urls: ['https://a.test/', 'https://b.test/x'], active: 1 }, manager: { urls: ['https://c.test/'], active: null } },
  'usage-counts.json': {
    version: 1,
    files: [['/home/me/.claude/projects/-work-api/a.jsonl', {
      size: 2048, modified: 1_798_100_000_000.25, directory: '/work/api', session: SESSION, allTime: 512, samples: [{ at: 1_798_100_000_000, tokens: 512 }], cache: null,
    }]],
  },
};

function folder(files: Record<string, unknown> = FILES): string {
  const userData = temporaryFolder('import-');
  for (const [name, content] of Object.entries(files)) writeFileSync(path.join(userData, name), typeof content === 'string' ? content : JSON.stringify(content));
  return userData;
}

// A launch on the folder: the records opened, the files read in, and what was said.
function launch(userData: string) {
  const file = path.join(userData, 'dashboard.sqlite');
  const told: string[] = [];
  const logged: string[] = [];
  const database = openRecords(file, () => undefined);
  const read = () => importOldFiles(database, file, userData, { tell: (message) => told.push(message), log: (message) => logged.push(message) });
  read();
  return { file, database, told, logged, read, state: keptState(database, (_kind, error) => { throw error; }) };
}

const outcomes = (database: DatabaseSync) => Object.fromEntries(database.prepare('SELECT name, outcome FROM imported_files').all().map((row) => [row.name, row.outcome]));

describe('importOldFiles', () => {
  it('brings over the open projects with their layout', () => {
    const { state, database } = launch(folder());
    const layout = parseSession(state.value('layout').read());
    expect(layout).toEqual(parseSession(FILES['session.json']));
    expect(layout.pages.map((page) => page.path)).toEqual(['/work/api', '/work/web']);
    expect(layout.pages[0]?.claude[1]).toMatchObject({ session: SESSION, dispatcher: '/work/api' });
    database.close();
  });

  it('brings over every start waiting in the queue, in its order', () => {
    const { state, database } = launch(folder());
    const queue = parseQueue(state.value('pane-queue').read());
    expect(queue).toEqual(FILES['pane-queue.json']);
    database.close();
  });

  it('brings over the sessions: what each main was in, the workers on a screen, the list and the names', () => {
    const { state, database } = launch(folder());
    expect(state.rows('main-conversations').read()).toEqual(FILES['chat-sessions.json']);
    expect(savedContext(state.rows('main-contexts').read()['/work/api'], SESSION)).toEqual({ tokens: 84_213, cache: { at: 1_798_100_000_000, tier: '1h' } });
    expect(savedScreens(state.value('screen-workers').read())).toEqual(FILES['screen-workers.json']);
    expect(parseSessionIndex(state.rows('session-index').read())).toEqual(FILES['session-index.json']);
    expect(state.rows('project-names').read()).toEqual(FILES['project-names.json']);
    database.close();
  });

  it('brings over each project\'s browser tabs', () => {
    const { state, database } = launch(folder());
    expect(Object.fromEntries(readSavedTabs(state.rows('browser-tabs').read()))).toEqual(FILES['browser-tabs.json']);
    database.close();
  });

  it('brings over the token counts, so the first launch does not read every log again', () => {
    const { state, database } = launch(folder());
    expect([...loadCounts(state.texts('usage-counts').read())]).toEqual((FILES['usage-counts.json'] as { files: unknown[] }).files);
    database.close();
  });

  it('leaves every file as it was, for a 2.x app opened after', () => {
    const userData = folder();
    const before = Object.keys(FILES).map((name) => [readFileSync(path.join(userData, name), 'utf8'), statSync(path.join(userData, name)).mtimeMs]);
    launch(userData).database.close();
    expect(Object.keys(FILES).map((name) => [readFileSync(path.join(userData, name), 'utf8'), statSync(path.join(userData, name)).mtimeMs])).toEqual(before);
  });

  it('does not read them again on a second start, whatever they say by then', () => {
    const userData = folder();
    const first = launch(userData);
    first.state.value('layout').write({ pages: [{ path: '/work/new' }], activeIndex: 0 });
    first.database.close();
    // A 2.x app opened in between.
    writeFileSync(path.join(userData, 'session.json'), JSON.stringify({ pages: [{ path: '/work/old' }] }));
    const second = launch(userData);
    expect(parseSession(second.state.value('layout').read()).pages.map((page) => page.path)).toEqual(['/work/new']);
    expect([second.told, second.logged]).toEqual([[], []]);
    second.database.close();
  });

  it('says nothing on a computer that never ran 2.x, and does not look again', () => {
    const { database, told, logged } = launch(folder({}));
    expect([told, logged]).toEqual([[], []]);
    expect(new Set(Object.values(outcomes(database)))).toEqual(new Set(['missing']));
    database.close();
  });

  it.each(Object.keys(FILES))('starts without a damaged %s, says so once, and brings over the rest', (damaged) => {
    const userData = folder({ ...FILES, [damaged]: '{"pages": [{"pa' });
    const { database, told, read } = launch(userData);
    expect(told).toEqual([expect.stringContaining(`(${damaged})`)]);
    expect(outcomes(database)).toEqual({ ...Object.fromEntries(Object.keys(FILES).map((name) => [name, 'imported'])), [damaged]: 'damaged' });
    read();
    expect(told).toHaveLength(1);
    database.close();
  });

  it('names every damaged file in one message, JSON of another shape included', () => {
    const { database, told, state } = launch(folder(Object.fromEntries(Object.keys(FILES).map((name) => [name, '7']))));
    expect(told).toHaveLength(1);
    for (const name of Object.keys(FILES)) expect(told[0]).toContain(`(${name})`);
    expect(state.value('layout').read()).toBeUndefined();
    database.close();
  });

  // A full disk. The records open on the next start, and nothing in them says the files were read.
  it('keeps nothing of an import that fails, and starts it again on the next launch', () => {
    const userData = folder();
    const file = path.join(userData, 'dashboard.sqlite');
    const full = openRecords(file, () => undefined);
    full.exec("CREATE TRIGGER full BEFORE INSERT ON imported_files BEGIN SELECT RAISE(ABORT, 'disk is full'); END");
    expect(() => importOldFiles(full, file, userData, { tell: () => undefined, log: () => undefined }))
      .toThrow(/cannot bring your open projects.*disk is full.*next start tries again/s);
    expect(full.prepare('SELECT * FROM state').all()).toEqual([]);
    expect(full.prepare('SELECT * FROM imported_files').all()).toEqual([]);
    full.exec('DROP TRIGGER full');
    full.close();
    const { database, state } = launch(userData);
    expect(parseSession(state.value('layout').read()).pages).toHaveLength(2);
    database.close();
  });

  it('has what it brought over after the app is killed before it closes', () => {
    const { file, database } = launch(folder());
    const after = openRecords(copyAsKilled(file), () => undefined);
    expect(parseSession(keptState(after, () => undefined).value('layout').read()).pages).toHaveLength(2);
    expect(outcomes(after)).toEqual(outcomes(database));
    after.close();
    database.close();
  });

  // Months later: the queue in the old files would start work that was finished long ago.
  it('does not go back to the old files when the records were damaged and replaced', () => {
    const userData = folder();
    launch(userData).database.close();
    writeFileSync(path.join(userData, 'dashboard.sqlite'), 'damaged');
    const { database, state, read, told } = launch(userData);
    expect(told).toEqual([expect.stringMatching(/were damaged.*beside dashboard\.sqlite, ending in \.broken\. Not read in: session\.json, .*usage-counts\.json/)]);
    expect(state.value('layout').read()).toBeUndefined();
    expect(new Set(Object.values(outcomes(database)))).toEqual(new Set(['skipped']));
    // A file a later version adds to the list is that version's to read, damaged once or not.
    database.exec("DELETE FROM imported_files WHERE name = 'project-names.json'");
    read();
    expect(state.rows('project-names').read()).toEqual(FILES['project-names.json']);
    expect(state.value('layout').read()).toBeUndefined();
    database.close();
  });

  // The records of a build that kept only events, damaged before this version first started.
  it('says so when it skips files that were never read in, and names only the ones there', () => {
    const userData = folder({ 'session.json': FILES['session.json'] });
    writeFileSync(path.join(userData, 'dashboard.sqlite.broken'), 'damaged');
    const { file, database, told, logged, read } = launch(userData);
    expect(told).toEqual([expect.stringMatching(/Not read in: session\.json\.$/)]);
    expect(logged).toEqual([expect.stringContaining(`session.json, in ${userData}. The damaged records are beside ${file},`)]);
    read();
    expect(told).toHaveLength(1);
    database.close();
  });

  it('says nothing of skipped files when there are none', () => {
    const userData = folder({});
    writeFileSync(path.join(userData, 'dashboard.sqlite.broken'), 'damaged');
    const { database, told } = launch(userData);
    expect(told).toEqual([]);
    database.close();
  });
});
