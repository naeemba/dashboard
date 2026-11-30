import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEFAULT_JOB_SETTINGS } from '../../shared/settings/job-settings';
import type { SpawnRequest, Survivor } from '../panes/pane-host-protocol';
import type { PaneShell } from '../panes/pane-shell';
import { temporaryFolder } from '../testing/temporary-folder';
import { jobKey } from './job-command';
import { writeJobs } from './job-store';
import type { Job } from './jobs';
import { jobRunner, type JobRunnerMain } from './job-runner';

// A shell the test ends by hand.
function fakeShell(pid: number): PaneShell & { exit(code: number): void } {
  let onExit: ((event: { exitCode: number }) => void) | undefined;
  return {
    pid, process: 'sh', cols: 80, rows: 24, write: () => undefined, resize: () => undefined, kill: () => undefined,
    pause: () => undefined, resume: () => undefined, onData: () => undefined,
    onExit: (listener) => { onExit = listener; },
    exit: (code) => onExit?.({ exitCode: code }),
  };
}

const PROJECT = '/work/app';

// The runner on stand-ins: project app open in slot 1, a worker alive in 1:2, every prompt kept.
function runner(kept: { survivor: Survivor; shell: PaneShell }[] = [], userData = temporaryFolder('job-runner-')) {
  const spawned: { request: SpawnRequest; shell: ReturnType<typeof fakeShell> }[] = [];
  const said: string[] = [];
  const stopped: string[] = [];
  const main: JobRunnerMain = {
    userData,
    settings: () => DEFAULT_JOB_SETTINGS,
    machine: () => ({ cores: 16, load: 0, availableGigabytes: 20, outside: [] }),
    host: {
      spawn(request) {
        const shell = fakeShell(100 + spawned.length);
        spawned.push({ request, shell });
        return shell;
      },
      adopt: (folder) => (folder === 'dashboard-jobs' ? kept : []),
      killKept: (key) => { said.push(`kill ${key}`); },
    },
    scoped: async (request) => ({ file: 'systemd-run', args: ['--', request.file, ...request.args], unit: `job-${request.id}-x.scope` }),
    stopJobScope: (unit) => { stopped.push(unit); },
    slotOfProject: (projectPath) => (projectPath === PROJECT ? 1 : -1),
    workerAlive: (pane) => pane === '1:2',
    promptWorker: (pane, text) => { said.push(`${pane} ${text.split('\n')[0]}`); },
    tellMain: (slot, text) => { said.push(`main ${slot} ${text.split('\n')[0]}`); },
  };
  return { runs: jobRunner(main), spawned, said, stopped, userData };
}

const settle = () => new Promise((resolve) => { setImmediate(resolve); });
const register = (runs: ReturnType<typeof runner>['runs'], pane: string, command = 'pnpm check') =>
  runs.run.call({ command, folder: PROJECT, environment: { SHELL: '/bin/zsh' }, pane, paneProject: PROJECT });

describe('jobRunner', () => {
  it('runs a job as a headless pane in its scope, with the asking call\'s folder and environment', async () => {
    const { runs, spawned } = runner();
    runs.start();
    await register(runs, '1:2');
    await settle();
    expect(spawned).toHaveLength(1);
    const { request } = spawned[0];
    expect(request).toMatchObject({ key: jobKey('j1'), cwd: PROJECT, env: { SHELL: '/bin/zsh' }, scope: { unit: 'job-app-j1-x.scope' } });
    expect(request.args.slice(-3)).toEqual(['/bin/zsh', '-c', 'pnpm check']);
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

  it('tells main when the worker\'s agent is gone', async () => {
    const { runs, spawned, said } = runner();
    runs.start();
    await register(runs, '1:3');
    await settle();
    spawned[0].shell.exit(1);
    expect(said).toEqual([expect.stringMatching(/^main 1 job j1 .*registered from pane 1:3/)]);
  });

  it('stops a cancelled job\'s shell and its scope', async () => {
    const { runs, stopped } = runner();
    runs.start();
    await register(runs, '1:2');
    await settle();
    await runs.cancel.call({ id: 'j1', pane: '1:2', paneProject: PROJECT });
    expect(stopped).toEqual(['job-app-j1-x.scope']);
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
    const shell = fakeShell(7);
    const survivor = { key: jobKey('j1'), pid: 7, file: 'sh', args: [], cwd: PROJECT, cols: 80, rows: 24, foreground: 'sh', screen: '' };
    const { runs, said } = runner([{ survivor, shell }], userData);
    runs.start();
    expect(said).toEqual([expect.stringMatching(/^1:2 job j2 .*: exit 0/)]);
    shell.exit(1);
    expect(said[1]).toMatch(/^1:2 job j1 .*: exit 1/);
  });
});
