import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { expect, it, vi } from 'vitest';
import type { ProjectOpen } from '../shared/app/bridge';
import { addCard, columnNamed, emptyBoard } from '../shared/board/board';
import { LOCAL_SCREEN } from '../shared/remote-host/screens';
import { builtInThemeOf } from '../shared/settings/theme-choice';
import { fakePorts } from './actions/browser/browser-fixture';
import type { CorePorts } from './core-ports';
import { temporaryFolder } from './testing/temporary-folder';

// app-rule-3: whatever core reaches, however far down, none of it is Electron.
vi.mock('electron', () => { throw new Error('core imported electron'); });

const refused = (what: string) => (): never => { throw new Error(`core started and asked to ${what}`); };

// Everything core finds for itself, from a home of its own: no program on the PATH reaches this
// machine's systemd, git or gh, and no GitHub is asked for a release.
const home = temporaryFolder('core-');
for (const name of Object.keys(process.env)) if (/^(DASHBOARD_|XDG_)/.test(name)) vi.stubEnv(name, undefined);
for (const name of ['HOME', 'USERPROFILE']) vi.stubEnv(name, home);
vi.stubEnv('PATH', path.join(home, 'no-programs'));
vi.stubEnv('SHELL', undefined);
vi.stubGlobal('fetch', () => Promise.reject(new Error('no network in this test')));
// Some of core reads the home as it is imported, so neither may happen before the lines above.
expect(homedir()).toBe(home);
// Out here, where no test's limit counts it: core is some 550 files to load (workflow-decision-15).
const { startCore } = await import('./core');

it('does not start on a settings.json that does not read, and leaves it and the record of its workers alone', () => {
  const userData = path.join(home, 'stopped-user-data');
  const settingsFolder = path.join(home, '.config', 'dashboard');
  mkdirSync(userData);
  mkdirSync(settingsFolder, { recursive: true });
  const settingsFile = path.join(settingsFolder, 'settings.json');
  const broken = '{\n  "font": { "size": 14 },,\n  "rules": { "main": "safe" }\n}\n';
  writeFileSync(settingsFile, broken);
  // The pane a worker is in, which a launch that goes on clears.
  const workers = JSON.stringify([{ path: home, branch: 'fix', pane: 3 }]);
  writeFileSync(path.join(userData, 'worktrees.json'), workers);
  try {
    expect(() => startCore({
      paths: { home, userData, temporary: home, app: home, resources: home }, packaged: false,
      stopLaunch: (title, detail) => { throw new Error(`${title}: ${detail}`); },
    } as CorePorts)).toThrow(`${settingsFile} does not read, line 2: one comma too many`);
    expect(readFileSync(settingsFile, 'utf8')).toBe(broken);
    expect(readFileSync(path.join(userData, 'worktrees.json'), 'utf8')).toBe(workers);
    expect(readdirSync(userData)).toEqual(['worktrees.json']);
  } finally {
    rmSync(settingsFolder, { recursive: true });
  }
});

it('starts in plain Node on a temporary folder, opens and closes a project, keeps a card and stops', async () => {
  const folders = { userData: path.join(home, 'user-data'), temporary: path.join(home, 'temporary'), project: path.join(home, 'project') };
  for (const folder of Object.values(folders)) mkdirSync(folder);
  const sent: string[] = [];
  const core = startCore({
    version: '3.0.0-test', packaged: false,
    paths: { home, userData: folders.userData, temporary: folders.temporary, app: home, resources: home },
    now: Date.now,
    hold: () => undefined,
    stopLaunch: (title, detail) => { throw new Error(`${title}: ${detail}`); },
    window: { send: (channel) => { sent.push(channel); }, raise: () => undefined, recolour: () => undefined },
    notify: refused('show a notice'), openLink: refused('open a link'), chooseFolder: refused('choose a folder'),
    browser: { views: () => ({ ports: fakePorts(), pages: {} as never, shown: () => null }), fetchFile: refused('fetch a file') },
    updates: { squirrel: {} as never, relaunch: refused('relaunch') },
    startProgramHelper: () => null,
    quit: refused('quit'), quitNow: refused('quit'),
  });
  try {
    const ask = (channel: string, ...asked: unknown[]): Promise<unknown> => core.table.invoke(LOCAL_SCREEN, channel, asked);
    expect(await ask('settings:read')).toMatchObject({ settings: core.settings() });
    // Nobody was here before: the computer's theme, and the welcome screen once.
    core.openAs?.(false);
    expect(builtInThemeOf(core.settings().theme)?.id).toBe('github-light');
    expect([await ask('welcome:due'), await ask('welcome:due')]).toEqual([true, false]);

    const opened = await ask('projects:open', folders.project) as ProjectOpen;
    expect(opened).toMatchObject({ index: 0 });
    expect(sent).toContain('projects:change');

    const board = emptyBoard();
    const { board: withCard } = addCard(board, { column: columnNamed(board, 'To do'), card: 0 }, 'a-card', 'Runs without a window');
    await ask('board:write', folders.project, board, withCard);
    expect(JSON.stringify(await ask('board:read', folders.project))).toContain('Runs without a window');
    // Its records are in the folder it was given, never the person's ~/.dashboard (records-decision-2).
    expect(existsSync(path.join(folders.userData, 'dashboard.sqlite'))).toBe(true);

    // Closed first: Windows removes no folder a watcher still holds.
    expect(await ask('projects:close', { slot: 0, name: 'project', names: [], onlyCheck: false })).not.toHaveProperty('refused');
  } finally {
    core.stop();
  }
});
