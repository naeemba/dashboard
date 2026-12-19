import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { temporaryFolder } from '../testing/temporary-folder';
import { posixCommandsSuite } from '../testing/windows-skips';
import { relaunchCommand } from './relaunch';

const wait = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds));

posixCommandsSuite('relaunchCommand', () => {
  it('starts the app with its arguments only once the pipe has closed and the old process is gone', async () => {
    const marker = join(temporaryFolder('relaunch-'), 'started');
    const oldApp = spawn(process.execPath, ['-e', 'setInterval(() => undefined, 1000)'], { stdio: 'ignore' });
    const oldAppExited = new Promise((resolve) => oldApp.once('exit', resolve));
    const command = relaunchCommand(oldApp.pid ?? 0, process.execPath, [
      '-e',
      `require('fs').writeFileSync(${JSON.stringify(marker)}, process.argv[1])`,
      'second',
    ]);
    const child = spawn(command.command, command.args, { stdio: ['pipe', 'ignore', 'ignore'] });
    const exited = new Promise((resolve) => child.once('exit', resolve));
    await wait(300);
    expect(existsSync(marker)).toBe(false);
    // What the restarting app's shutdown does to the pipe, before its process is gone.
    child.stdin.end();
    await wait(300);
    expect(existsSync(marker)).toBe(false);
    oldApp.kill();
    await oldAppExited;
    await exited;
    expect(readFileSync(marker, 'utf8')).toBe('second');
  });
});
