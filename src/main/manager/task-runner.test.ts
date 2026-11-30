import { existsSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import type { ScopedCommand } from '../processes/scope';
import type { TaskResult } from '../../shared/manager/tasks';
import { taskRunner } from './task-runner';
import { temporaryFolders } from '../command/pane-temporary';
import { temporaryFolder } from '../testing/temporary-folder';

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

  // A task is no pane, so nothing else hands it a temporary folder: it runs in one of its own, gone
  // when it ends.
  it.skipIf(process.platform === 'win32')('runs each task with TMPDIR at a folder of its own, removed at its end', async () => {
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
