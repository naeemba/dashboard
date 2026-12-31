import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { RESULT_LINES } from '../../shared/jobs/job-result';
import { DEFAULT_JOB_SETTINGS } from '../../shared/settings/job-settings';
import { paneKey, type SpawnRequest, type Survivor } from '../panes/pane-host-protocol';
import type { PaneShell } from '../panes/pane-shell';
import { temporaryFolder } from '../testing/temporary-folder';
import { jobKey } from './job-command';
import { temporaryFolders } from '../command/pane-temporary';
import { writeJobs } from './job-store';
import type { Job } from './jobs';
import { jobRunner, type JobRunnerMain } from './job-runner';

// A shell the test ends by hand: `exit` as the wrapper does, its code written to the exit file, and
// `lose` as a lost pane host does, with none written.
function fakeShell(pid: number, exitPath: string): PaneShell & { exit(code: number): void; lose(): void } {
  let onExit: ((event: { exitCode: number }) => void) | undefined;
  return {
    pid, process: 'sh', cols: 80, rows: 24, write: () => undefined, resize: () => undefined, kill: () => undefined,
    pause: () => undefined, resume: () => undefined, onData: () => undefined,
    onExit: (listener) => { onExit = listener; },
    exit: (code) => {
      writeFileSync(exitPath, `${code}\n`);
      onExit?.({ exitCode: code });
    },
    lose: () => onExit?.({ exitCode: 1 }),
  };
}

const PROJECT = '/work/app';

// The runner on stand-ins: project app open in slot 1, a worker alive in 1:2, every prompt kept.
function runner(kept: { survivor: Survivor; shell: PaneShell }[] = [], userData = temporaryFolder('job-runner-'), temporary = temporaryFolders(null)) {
  const spawned: { request: SpawnRequest; shell: ReturnType<typeof fakeShell> }[] = [];
  const said: string[] = [];
  const prompts: string[] = [];
  const stopped: string[] = [];
  const scopes: Parameters<JobRunnerMain['scoped']>[0][] = [];
  const main: JobRunnerMain = {
    userData,
    settings: () => DEFAULT_JOB_SETTINGS,
    machine: async () => ({ cores: 16, load: 0, availableGigabytes: 20, outside: [] }),
    host: {
      spawn(request) {
        const shell = fakeShell(100 + spawned.length, request.args[4]);
        spawned.push({ request, shell });
        return shell;
      },
      adopt: (folder) => (folder === 'dashboard-jobs' ? kept : []),
      killKept: (key) => { said.push(`kill ${key}`); },
    },
    temporary,
    sandboxed: async ({ session, command }, file) => ({ folder: path.dirname(file), command: `sandboxed ${session} ${path.basename(file)} ${command}`, environment: { SHELL: '/bin/app-shell' } }),
    scoped: async (request) => {
      scopes.push(request);
      return { file: 'systemd-run', args: ['--', request.file, ...request.args], unit: `job-${request.id}-x.scope` };
    },
    stopJobScope: (unit, action) => { stopped.push(`${unit} ${action}`); },
    slotOfProject: (projectPath) => (projectPath === PROJECT ? 1 : -1),
    workerAlive: (pane) => pane === '1:2',
    promptWorker: (pane, text) => {
      said.push(`${pane} ${text.split('\n')[0]}`);
      prompts.push(text);
      return null;
    },
    tellMain: (slot, text) => { said.push(`main ${slot} ${text.split('\n')[0]}`); },
    tellProject: (projectPath, text) => { said.push(`main of ${projectPath} ${text.split('\n')[0]}`); },
    changed: () => undefined,
  };
  return { runs: jobRunner(main), spawned, said, prompts, stopped, scopes, userData };
}

const settle = () => new Promise((resolve) => { setImmediate(resolve); });
const register = (runs: ReturnType<typeof runner>['runs'], pane: string, command = 'pnpm check') =>
  runs.run.call({ command, folder: PROJECT, environment: { SHELL: '/bin/zsh' }, pane, paneProject: PROJECT });

describe('jobRunner', () => {
  it('runs a job as a headless pane in its scope, with the asking call\'s folder and environment', async () => {
    const { runs, spawned, scopes } = runner();
    runs.start();
    await register(runs, '1:2');
    await settle();
    expect(spawned).toHaveLength(1);
    const { request } = spawned[0];
    expect(request).toMatchObject({ key: jobKey('j1'), cwd: PROJECT, env: { SHELL: '/bin/zsh' }, scope: { unit: 'job-app-j1-x.scope' } });
    // The scope reads the asker's environment, so a NODE_OPTIONS heap the asker set wins over the job's.
    expect(scopes[0].environment).toEqual(request.env);
    expect(request.args.slice(-3)).toEqual(['/bin/zsh', '-c', 'pnpm check']);
  });

  it('runs a job of an agent in the sandbox as what makes it one, with none of the call\'s environment', async () => {
    const { runs, spawned } = runner();
    runs.start();
    await runs.run.call({ command: 'pnpm check', folder: PROJECT, environment: { SHELL: '/bin/zsh', PATH: '/tmp/mine' }, pane: '1:2', paneProject: PROJECT, session: 's1' });
    await settle();
    const { request } = spawned[0];
    expect(request.args.slice(-3)).toEqual(['/bin/app-shell', '-c', 'sandboxed s1 j1.start.json pnpm check']);
    expect(request.env).not.toHaveProperty('PATH');
    expect(request.cwd).toBe(path.dirname(request.args[3]));
  });

  // A job outlives the pane that asked for it, so it runs in a folder of its own, which the pane's
  // close leaves alone and the job's end removes.
  it('runs a job in its own temporary folder, kept through its pane\'s close until the job ends', async () => {
    const folders = temporaryFolders(temporaryFolder('job-runner-temporary-'));
    const { runs, spawned, scopes } = runner([], temporaryFolder('job-runner-'), folders);
    runs.start();
    const pane = folders.take(paneKey(PROJECT, 2));
    await register(runs, '1:2');
    await settle();
    const { request, shell } = spawned[0];
    const own = folders.take(jobKey('j1')) ?? '';
    expect(request.env).toMatchObject({ TMPDIR: own, TMP: own, TEMP: own });
    expect(scopes[0].environment).toEqual(request.env);
    expect(own).not.toBe(pane);
    folders.release(paneKey(PROJECT, 2));
    folders.releaseProject(PROJECT);
    await vi.waitFor(() => { expect(existsSync(pane ?? '')).toBe(false); });
    expect(existsSync(own)).toBe(true);
    shell.exit(0);
    await vi.waitFor(() => { expect(existsSync(own)).toBe(false); });
  });

  it('types the result into a live worker, and into main\'s queue for a main', async () => {
    const { runs, spawned, said } = runner();
    runs.start();
    await register(runs, '1:2');
    await register(runs, '1:0', 'pnpm build');
    await settle();
    spawned[0].shell.exit(0);
    await settle();
    spawned[1].shell.exit(2);
    expect(said).toEqual([
      expect.stringMatching(/^1:2 job j1 `pnpm check` in \/work\/app: exit 0/),
      expect.stringMatching(/^main 1 job j2 `pnpm build` in \/work\/app: exit 2/),
    ]);
  });

  it('reads the end of a job\'s log for the queues screen, and nothing for a job it does not keep', async () => {
    const userData = temporaryFolder('job-runner-');
    const { runs } = runner([], userData);
    runs.start();
    await register(runs, '1:2');
    const log = path.join(userData, 'jobs', 'j1.log');
    writeFileSync(log, 'one\ntwo\n');
    expect(runs.logTail('j1')).toEqual({ log, lines: ['one', 'two'] });
    expect(runs.logTail('j9')).toBeNull();
    // Past what is read: the line the read began in is cut, here mid-character, and left out.
    writeFileSync(log, `${'é'.repeat(600_000)}\nlast\n`);
    expect(runs.logTail('j1')).toEqual({ log, lines: ['last'] });
    // One line longer than what is read: its tail, without the cut character.
    writeFileSync(log, `${'é'.repeat(600_000)}x`);
    expect(runs.logTail('j1')).toEqual({ log, lines: [`${'é'.repeat(511_999)}x`] });
  });

  it('leads a failing job\'s result with what its log says failed, from before the lines it shows', async () => {
    const userData = temporaryFolder('job-runner-');
    const { runs, spawned, prompts } = runner([], userData);
    runs.start();
    await register(runs, '1:2');
    await settle();
    const after = Array.from({ length: RESULT_LINES + 5 }, (_, index) => `line ${index}`);
    writeFileSync(path.join(userData, 'jobs', 'j1.log'), [' FAIL  src/a.test.ts > x', ...after].join('\n'));
    spawned[0].shell.exit(1);
    expect(prompts[0]).toContain('Failed:\n1 failing test file:\nsrc/a.test.ts\n');
  });

  it('tells main when the worker\'s agent is gone', async () => {
    const { runs, spawned, said } = runner();
    runs.start();
    await register(runs, '1:3');
    await settle();
    spawned[0].shell.exit(1);
    expect(said).toEqual([expect.stringMatching(/^main of \/work\/app job j1 .*registered from pane 1:3/)]);
  });

  it('ends a job whose pane host was lost with no exit code, not as a failing run', async () => {
    const { runs, spawned, said } = runner();
    runs.start();
    await register(runs, '1:2');
    await settle();
    spawned[0].shell.lose();
    expect(said).toEqual([expect.stringMatching(/^1:2 job j1 .*: ended with no exit code/)]);
  });

  it('stops a cancelled job\'s shell and its scope', async () => {
    const { runs, stopped } = runner();
    runs.start();
    await register(runs, '1:2');
    await settle();
    await runs.cancel.call({ id: 'j1', pane: '1:2', paneProject: PROJECT });
    expect(stopped).toEqual(['job-app-j1-x.scope job.cancel']);
  });

  it('stops a job past the ceiling, its scope logged as job.ceiling', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'Date'] });
    try {
      const { runs, stopped } = runner();
      runs.start();
      await register(runs, '1:2');
      await settle();
      vi.advanceTimersByTime(DEFAULT_JOB_SETTINGS.ceilingMinutes * 60_000);
      expect(stopped).toEqual(['job-app-j1-x.scope job.ceiling']);
    } finally {
      vi.useRealTimers();
    }
  });

  it('listens again to a job the pane host kept, and reads the exit file of one it did not', async () => {
    const userData = temporaryFolder('job-runner-');
    const job = (id: string): Job => ({
      id, command: 'pnpm check', folder: PROJECT, worktree: `/work/${id}`, environment: {}, askers: [{ pane: '1:2', paneProject: PROJECT, gone: false }],
      queuedAt: '2026-11-30T09:00:00.000Z', log: path.join(userData, 'jobs', `${id}.log`), state: 'running', startedAt: '2026-11-30T09:00:00.000Z',
    });
    writeJobs(path.join(userData, 'jobs.json'), { next: 3, jobs: [job('j1'), job('j2')] });
    mkdirSync(path.join(userData, 'jobs'));
    writeFileSync(path.join(userData, 'jobs', 'j2.exit'), '0\n');
    const shell = fakeShell(7, path.join(userData, 'jobs', 'j1.exit'));
    const survivor = { key: jobKey('j1'), pid: 7, file: 'sh', args: [], cwd: PROJECT, cols: 80, rows: 24, foreground: 'sh', screen: '' };
    const { runs, said } = runner([{ survivor, shell }], userData);
    runs.start();
    expect(said).toEqual([expect.stringMatching(/^1:2 job j2 .*: exit 0/)]);
    shell.exit(1);
    expect(said[1]).toMatch(/^1:2 job j1 .*: exit 1/);
  });
});
