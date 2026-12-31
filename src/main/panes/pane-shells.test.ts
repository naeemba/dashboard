import { describe, expect, it } from 'vitest';
import { callsOf } from '../testing/source-files';
import { terminalId, EDITOR_INDEX } from '../../shared/panes/terminals';
import { screens } from '../../shared/remote-host/screens';
import type { PaneHost } from './pane-host-client';
import { foregroundName, type PaneShell, type ShellExit } from './pane-shell';
import { plainShellArguments } from '../../shared/panes/shell';
import type { SpawnRequest } from './pane-host-protocol';
import { paneShells } from './pane-shells';
import type { Death } from './dead-agent';
import { editorSocket, keptEditorSocket } from '../nvim/nvim-remote';
import type { ScopeRequest } from '../processes/scope';
import { paneLeases } from '../command/pane-environment';
import { temporaryFolders } from '../command/pane-temporary';

// A shell that runs nothing until a test prints from it or ends it, kept or not.
type FakeShell = PaneShell & { print(data: string): void; exit(event: ShellExit): void };
function fakeShell(kept?: boolean): FakeShell {
  let printed: (data: string) => void = () => undefined;
  let exited: (event: ShellExit) => void = () => undefined;
  return {
    pid: 1, process: 'zsh', cols: 80, rows: 24, kept,
    write: () => undefined, resize: () => undefined, kill: () => undefined, pause: () => undefined, resume: () => undefined,
    onData: (listener) => { printed = listener; }, onExit: (listener) => { exited = listener; },
    print: (data) => { printed(data); }, exit: (event) => { exited(event); },
  };
}

// A plain pane's shell on the machine the test runs on: a login shell on a mac only (panes-decision-2).
const LOGIN = plainShellArguments('/bin/zsh', process.platform);

const EDITOR = terminalId(0, EDITOR_INDEX);
const WORKER = terminalId(0, 1);
const AGENT = terminalId(0, 2);

// Every scope asked for is granted as `<kind>-<id>.scope`, wrapping the command in `scoped`.
function shells({ holds = true, spawnFails = false, shellCommand = '/bin/zsh' } = {}) {
  let hostSpawned = 0;
  const told: string[] = [];
  const requests: SpawnRequest[] = [];
  const ended: [string, Death][] = [];
  const spawned: FakeShell[] = [];
  const sent: unknown[][] = [];
  const released: string[] = [];
  const host = {
    spawn: (request: SpawnRequest) => {
      hostSpawned += 1; requests.push(request);
      if (spawnFails) throw new Error('no such file');
      const shell = fakeShell(true);
      spawned.push(shell);
      return shell;
    },
    holds: () => holds,
  } as unknown as PaneHost;
  const made = paneShells({
    host,
    commands: new Map([
      [EDITOR, { args: 'editor', directory: '/work' }], [WORKER, { args: [], directory: '/work' }],
      [AGENT, { args: ['-ilc', 'claude'], directory: '/work' }],
    ]),
    screens: screens(), environment: {}, leases: paneLeases({ take: () => null, release: (projectPath, index) => { released.push(`${projectPath} ${index}`); }, releaseProject: () => undefined, prune: () => undefined }, temporaryFolders(null)),
    temporary: '/nonexistent', userData: '/nonexistent-user-data', shellCommand: () => shellCommand,
    scoped: (request: ScopeRequest) => ({ file: 'scoped', args: [request.file, ...request.args], unit: `${request.kind}-${request.id}.scope` }),
    projectPath: () => '/home/me/dashboard', send: (...message) => { sent.push(message); }, keepsScreens: () => false, ended: (id, death) => { ended.push([id, death]); },
    workerState: (id, state) => { told.push(`${id} ${state}`); }, turnOver: (id) => { told.push(`${id} over`); },
  });
  return { ...made, hostSpawned: () => hostSpawned, requests, ended, told, sent, released, spawned };
}

describe('paneShells', () => {
  // A stale shell command: the agent's pane is released, not counted as working under exit 127.
  it('ends an agent pane whose shell failed to spawn, exit 127', () => {
    const made = shells({ spawnFails: true });
    made.spawn(AGENT);
    expect(made.ended).toEqual([[AGENT, { code: 127, output: '', unstarted: 'no such file' }]]);
  });

  // Its main's notice says why it died from what it printed last (dead-agent.ts).
  it('ends a pane whose shell exited with the end of what it printed', () => {
    const made = shells();
    made.spawn(AGENT);
    made.spawned[0].print('Error: ');
    made.spawned[0].print('x'.repeat(20_000));
    made.spawned[0].exit({ exitCode: 1 });
    expect(made.ended).toEqual([[AGENT, { code: 1, output: 'x'.repeat(8000) }]]);
  });

  // The pane execs claude, so a kill -9 reaches it as node-pty's exit code 0 and the signal apart.
  it('ends a pane whose shell was killed with the signal', () => {
    const made = shells();
    made.spawn(AGENT);
    made.spawned[0].exit({ exitCode: 0, signal: 9 });
    expect(made.ended).toEqual([[AGENT, { code: 0, signal: 9, output: '' }]]);
  });

  it('ends a pane lost with its host with why', () => {
    const made = shells();
    made.spawn(AGENT);
    made.spawned[0].exit({ exitCode: 1, lost: 'its connection closed' });
    expect(made.ended).toEqual([[AGENT, { code: 1, output: '', lost: 'its connection closed' }]]);
  });

  it('ends a pane whose shell the host could not start with the host\'s error', () => {
    const made = shells();
    made.spawn(AGENT);
    made.spawned[0].exit({ exitCode: 127, unstarted: 'posix_spawnp failed.' });
    expect(made.ended).toEqual([[AGENT, { code: 127, output: '', unstarted: 'posix_spawnp failed.' }]]);
  });

  // A pane let go of is no death: its exit arrives after the drop and says nothing.
  it('does not end a pane it dropped', () => {
    const made = shells();
    made.spawn(AGENT);
    made.drop(AGENT);
    made.spawned[0].exit({ exitCode: 143 });
    expect(made.ended).toEqual([]);
  });

  // The renderer clears a dead pane on pty:start (page.ts's restartPane), so a failed spawn sends only
  // its exit and the old run's lines stay above it.
  it('tells the renderer a pane\'s shell started, and not when it failed to', () => {
    const started = shells();
    started.spawn(WORKER);
    expect(started.sent).toEqual([['pty:start', WORKER]]);
    const failed = shells({ spawnFails: true });
    failed.spawn(WORKER);
    expect(failed.sent).toEqual([['pty:exit', WORKER, 127]]);
  });

  // Every door into a dead pane reaches the renderer's reset because spawn is the one place a pane's
  // shell is started: a second host.spawn would start shells the renderer is never told about. The job
  // runner's is a job's headless shell (docs/jobs), which no pane shows.
  it('starts a shell in one place only', () => {
    expect(callsOf('host.spawn(')).toEqual({ 'src/main/panes/pane-shells.ts': 1, 'src/main/jobs/job-runner.ts': 1 });
  });

  // A screen's plain shell is spawned after main claims the worker: ending it would let the worker go.
  it('does not end a plain pane whose shell failed to spawn', () => {
    const made = shells({ spawnFails: true });
    made.spawn(WORKER);
    expect(made.ended).toEqual([]);
  });

  // The next launch reaches a kept nvim only under a name it can work out again: the project's.
  it('spawns the editor through the host, listening under the project\'s name while the host holds it', () => {
    const made = shells();
    made.spawn(EDITOR);
    expect(made.hostSpawned()).toBe(1);
    const kept = keptEditorSocket(process.platform, '/nonexistent-user-data', '/home/me/dashboard');
    expect(made.editorSocketOf(0)).toBe(kept);
    expect(made.requests[0].args.join(' ')).toContain(kept);
  });

  // A second Dashboard on the same user data is turned away by the host, and must not take the
  // first one's editor socket.
  it('names the editor\'s socket for this process when the host does not hold its shells', () => {
    expect(shells({ holds: false }).editorSocketOf(0)).toBe(editorSocket('/nonexistent', 0));
  });

  it('scopes an agent pane as an agent and a plain one as a shell, named after the project and pane', () => {
    const made = shells();
    made.spawn(AGENT);
    made.spawn(WORKER);
    expect(made.requests.map((request) => request.scope)).toEqual([
      { unit: 'agent-dashboard-2.scope', file: 'scoped', args: ['/bin/zsh', '-ilc', 'claude'] },
      { unit: 'shell-dashboard-1.scope', file: 'scoped', args: ['/bin/zsh', ...LOGIN] },
    ]);
    expect(made.requests[0]).toMatchObject({ file: '/bin/zsh', args: ['-ilc', 'claude'] });
    expect(made.requests[1]).toMatchObject({ file: '/bin/zsh', args: LOGIN });
    expect(made.scopeUnits.get(AGENT)).toBe('agent-dashboard-2.scope');
  });

  it('starts a plain pane\'s PowerShell with no arguments, having no -l', () => {
    const made = shells({ shellCommand: 'powershell.exe' });
    made.spawn(WORKER);
    expect(made.requests[0]).toMatchObject({ file: 'powershell.exe', args: [] });
  });

  // pane-shell.ts's foregroundName says why.
  it('marks an in-process shell past its runner on its first output, so a systemd-run started later reads as a program', () => {
    const made = shells();
    const listeners: ((data: string) => void)[] = [];
    const shell = { ...fakeShell(), onData: (listener: (data: string) => void) => listeners.push(listener) };
    made.listenTo(WORKER, shell, '/bin/zsh', undefined);
    listeners.forEach((listener) => listener('$ '));
    shell.process = 'systemd-run';
    // foregroundName, not foregroundOf: that one answers nothing on win32 by design.
    expect(foregroundName(shell)).toBe('systemd-run');
  });

  // program-status.ts says why the probe is answered and what a status tells.
  it('answers the OSC 7501 probe into the pty and tells main what the status says', () => {
    const made = shells();
    const listeners: ((data: string) => void)[] = [];
    const written: string[] = [];
    const shell = { ...fakeShell(), write: (data: string) => { written.push(data); }, onData: (listener: (data: string) => void) => listeners.push(listener) };
    made.listenTo(AGENT, shell, '/bin/zsh', undefined);
    listeners.forEach((listener) => { listener('\x1b]7501;?\x07'); listener('\x1b]7501;state=blocked:app=claude-code:kind=question\x07'); });
    expect(written).toEqual(['\x1b]7501;?\x07']);
    expect(made.told).toEqual([`${AGENT} blocked`]);
  });

  it('passes a pane host\'s reading through as it is, runner or not', () => {
    expect(foregroundName({ ...fakeShell(true), process: 'systemd-run' })).toBe('systemd-run');
  });

  it('forgets a pane\'s scope when the pane is dropped or its shell comes back unscoped', () => {
    const made = shells();
    made.spawn(AGENT);
    made.drop(AGENT);
    expect(made.scopeUnits.has(AGENT)).toBe(false);
    made.listenTo(WORKER, fakeShell(true), '/bin/zsh', 'pane-kept.scope');
    expect(made.scopeUnits.get(WORKER)).toBe('pane-kept.scope');
    made.listenTo(WORKER, fakeShell(true), '/bin/zsh', undefined);
    expect(made.scopeUnits.has(WORKER)).toBe(false);
  });

  it('hands project.close the scope of every pane of the project, the editor\'s included, and no other project\'s', () => {
    const made = shells();
    made.spawn(EDITOR);
    made.spawn(AGENT);
    made.listenTo(terminalId(1, 1), fakeShell(true), '/bin/zsh', 'pane-other-1.scope');
    expect(made.scopesIn(0).sort()).toEqual(['agent-dashboard-2.scope', 'shell-dashboard--1.scope']);
  });

  // A screen's Claude runs in a scope of its own, so stopping the shell's leaves what it started running.
  it('hands over the scopes of a pane\'s screens after its shell\'s, until the pane is dropped', () => {
    const made = shells();
    made.spawn(WORKER);
    made.screenScope(WORKER, 'agent-worker-1-first.scope');
    made.screenScope(WORKER, 'agent-worker-1-second.scope');
    const units = ['shell-dashboard-1.scope', 'agent-worker-1-first.scope', 'agent-worker-1-second.scope'];
    expect(made.scopesOf(WORKER)).toEqual(units);
    expect(made.scopesIn(0).sort()).toEqual([...units].sort());
    made.drop(WORKER);
    expect(made.scopesOf(WORKER)).toEqual([]);
    expect(made.scopesIn(0)).toEqual([]);
  });

  it('says work dies at quit only for a worker running in this process', () => {
    const made = shells();
    made.listenTo(EDITOR, fakeShell(), '/bin/zsh', undefined);
    expect(made.workDiesAtQuit()).toBe(false);
    made.listenTo(WORKER, fakeShell(true), '/bin/zsh', undefined);
    expect(made.workDiesAtQuit()).toBe(false);
    made.listenTo(WORKER, fakeShell(), '/bin/zsh', undefined);
    expect(made.workDiesAtQuit()).toBe(true);
  });

  // Otherwise the quit question promises an editor back that the quit kills.
  it('says the editor dies at quit only when it runs in this process', () => {
    const made = shells();
    made.listenTo(WORKER, fakeShell(), '/bin/zsh', undefined);
    expect(made.editorDiesAtQuit()).toBe(false);
    made.listenTo(EDITOR, fakeShell(true), '/bin/zsh', undefined);
    expect(made.editorDiesAtQuit()).toBe(false);
    made.listenTo(EDITOR, fakeShell(), '/bin/zsh', undefined);
    expect(made.editorDiesAtQuit()).toBe(true);
  });

  // Under the key spawn leased it by, so a closed pane's range goes to the next pane.
  it('frees a dropped pane\'s ports under its project and place', () => {
    const made = shells();
    made.spawn(WORKER);
    made.drop(WORKER);
    expect(made.released).toEqual(['/home/me/dashboard 1']);
  });
});
