import { existsSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import type { ScopedCommand, ScopeRequest } from '../processes/scope';
import type { TaskResult } from '../../shared/manager/tasks';
import { taskRunner } from './task-runner';
import { temporaryFolders } from '../command/pane-temporary';
import { temporaryFolder } from '../testing/temporary-folder';
import { posixCommandsOnly } from '../testing/windows-skips';

describe('taskRunner', () => {
  it('drops a run whose scope check was overtaken by a cancel, telling each row once', async () => {
    const sent: TaskResult[] = [];
    let answer: (command: ScopedCommand) => void = () => {};
    const tasks = taskRunner({
      send: (result) => sent.push(result),
      shellCommand: () => '/bin/sh',
      scoped: () => new Promise((resolve) => { answer = resolve; }),
      temporary: temporaryFolders(null),
    });
    const running = tasks.run('true', ['/work/api']);
    tasks.cancel();
    answer({ file: '/bin/sh', args: [], unit: null });
    await running;
    expect(sent.map((result) => [result.projectPath, result.state])).toEqual([['/work/api', 'cancelled']]);
  });

  // The scope reads the environment the task starts with, TMPDIR included; a run that never starts
  // leaves no folder behind.
  it('scopes each task with its own TMPDIR, and removes it when the run is dropped', async () => {
    const root = temporaryFolder('task-runner-');
    let asked: ScopeRequest | undefined;
    let answer: (command: ScopedCommand) => void = () => {};
    const tasks = taskRunner({
      send: () => undefined,
      shellCommand: () => '/bin/sh',
      scoped: (request) => { asked = request; return new Promise((resolve) => { answer = resolve; }); },
      temporary: temporaryFolders(root),
    });
    const running = tasks.run('true', ['/work/api']);
    const own = asked?.environment.TMPDIR ?? '';
    expect(path.dirname(own)).toBe(root);
    tasks.cancel();
    answer({ file: '/bin/sh', args: [], unit: null });
    await running;
    expect(existsSync(own)).toBe(false);
  });

  // A task is no pane, so nothing else hands it a temporary folder: it runs in one of its own, gone
  // when it ends.
  posixCommandsOnly('runs each task with TMPDIR at a folder of its own, removed at its end', async () => {
    const sent: TaskResult[] = [];
    const root = temporaryFolder('task-runner-');
    const folders = temporaryFolders(root);
    const tasks = taskRunner({
      send: (result) => sent.push(result),
      shellCommand: () => '/bin/sh',
      scoped: async () => ({ file: '/bin/sh', args: ['-c', 'printf %s "$TMPDIR"'], unit: null }),
      temporary: folders,
    });
    await tasks.run('ignored', ['/']);
    await vi.waitFor(() => { expect(sent.at(-1)?.state).toBe('done'); });
    const own = sent.at(-1)?.lastLine ?? '';
    expect(path.dirname(own)).toBe(root);
    await vi.waitFor(() => { expect(existsSync(own)).toBe(false); });
  });
});
