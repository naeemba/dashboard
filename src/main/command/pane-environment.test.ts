import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { environmentForPanes, keptCommands, paneCommands, leasedPaneEnvironment, paneLeases } from './pane-environment';
import type { PanePortLeases } from './pane-ports';
import type { TemporaryFolders } from './pane-temporary';
import { paneKey } from '../panes/pane-host-protocol';
import { temporaryFolder } from '../testing/temporary-folder';

function build(stamp: string): string {
  const folder = temporaryFolder('pane-commands-build-');
  for (const file of Object.values(paneCommands(folder))) writeFileSync(file, `${path.basename(file)} ${stamp}`);
  return folder;
}

describe('keptCommands', () => {
  it('points the panes at copies a rebuild does not touch, and a restart rewrites in the same place', () => {
    const kept = path.join(temporaryFolder('pane-commands-kept-'), 'commands');
    const installed = build('v1');
    const warnings: string[] = [];
    const warn = (line: string) => warnings.push(line);
    expect(keptCommands(installed, kept, warn)).toEqual(paneCommands(kept));
    writeFileSync(path.join(installed, 'dashboard-cli-entry.js'), 'dashboard-cli-entry.js v2');
    expect(readFileSync(path.join(kept, 'dashboard-cli-entry.js'), 'utf8')).toBe('dashboard-cli-entry.js v1');
    keptCommands(installed, kept, warn);
    expect(readFileSync(path.join(kept, 'dashboard-cli-entry.js'), 'utf8')).toBe('dashboard-cli-entry.js v2');
    expect(JSON.parse(readFileSync(path.join(kept, 'package.json'), 'utf8'))).toEqual({ type: 'commonjs' });
    expect(warnings).toEqual([]);
  });

  it('leaves the panes on the build\'s own files, and says why, when the copy fails', () => {
    const blocked = path.join(temporaryFolder('pane-commands-blocked-'), 'commands');
    mkdirSync(path.join(blocked, 'board-cli-entry.js'), { recursive: true });
    const installed = build('v1');
    const warnings: string[] = [];
    expect(keptCommands(installed, blocked, (line) => warnings.push(line))).toEqual(paneCommands(installed));
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain(blocked);
  });
});

describe('environmentForPanes', () => {
  const commands = paneCommands(path.join('/app', 'build'));

  it('hands every pane the commands, the socket and the userData folder over the app\'s own environment', () => {
    expect(environmentForPanes({ HOME: '/home/ann', DASHBOARD_SOCKET: '/old.sock' }, commands, '/run/s.sock', '/data', '/opt/Dashboard')).toEqual({
      HOME: '/home/ann',
      DASHBOARD_COMMAND: path.join('/app', 'build', 'dashboard-cli-entry.js'),
      DASHBOARD_BOARD: path.join('/app', 'build', 'board-cli-entry.js'),
      DASHBOARD_SESSION: path.join('/app', 'build', 'session-cli-entry.js'),
      DASHBOARD_SOCKET: '/run/s.sock',
      DASHBOARD_USER_DATA: '/data',
      DASHBOARD_APP: '/opt/Dashboard',
    });
  });

  // A development run's executable is Electron's own: started bare, it opens nothing.
  it('names no app to start when there is none to name', () => {
    expect(environmentForPanes({}, commands, '/run/s.sock', '/data', null)).not.toHaveProperty('DASHBOARD_APP');
  });
});

describe('leasedPaneEnvironment', () => {
  // Leases that note every call as `<kind> <arguments>`, answering a port and a folder or null.
  function leasing(port: number | null, folder: string | null, calls: string[] = []) {
    const releases = (kind: string) => ({
      releaseProject: (projectPath: string) => { calls.push(`${kind} releaseProject ${projectPath}`); },
      prune: (liveKeys: Iterable<string>) => { calls.push(`${kind} prune ${[...liveKeys].join(',')}`); },
    });
    const ports: PanePortLeases = {
      ...releases('ports'),
      take: (projectPath, index) => (calls.push(`ports take ${projectPath} ${index}`), port),
      release: (projectPath, index) => { calls.push(`ports release ${projectPath} ${index}`); },
    };
    const folders: TemporaryFolders = {
      ...releases('folder'),
      take: (key) => (calls.push(`folder take ${key}`), folder),
      release: (key) => { calls.push(`folder release ${key}`); },
    };
    return paneLeases(ports, folders);
  }

  it('hands a pane its id, its project, the port range it leases and its temporary folder', () => {
    const calls: string[] = [];
    expect(leasedPaneEnvironment({ HOME: '/home/ann', TMPDIR: '/tmp' }, '1:2', '/work/app', leasing(20_030, '/cache/t/a-2', calls))).toEqual({
      HOME: '/home/ann', DASHBOARD_PANE: '1:2', DASHBOARD_PANE_PROJECT: '/work/app', PORT: '20030', DASHBOARD_PORTS: '20030-20039',
      TMPDIR: '/cache/t/a-2', TMP: '/cache/t/a-2', TEMP: '/cache/t/a-2',
    });
    expect(calls).toEqual(['ports take /work/app 2', `folder take ${paneKey('/work/app', 2)}`]);
  });

  it('names no port when every range is leased, and keeps the inherited temporary folder without one', () => {
    const environment = leasedPaneEnvironment({ TMPDIR: '/tmp' }, '1:2', '/work/app', leasing(null, null));
    expect(environment).not.toHaveProperty('PORT');
    expect(environment.TMPDIR).toBe('/tmp');
  });

  // Every place that lets a pane go frees its ports and its folder together.
  it('frees both leases at each release', () => {
    const calls: string[] = [];
    const leases = leasing(null, null, calls);
    leases.release('/work/app', 2);
    leases.releaseProject('/work/app');
    leases.prune(new Set(['k']));
    expect(calls).toEqual([
      'ports release /work/app 2', `folder release ${paneKey('/work/app', 2)}`, 'ports releaseProject /work/app', 'folder releaseProject /work/app',
      'ports prune k', 'folder prune k',
    ]);
  });
});
