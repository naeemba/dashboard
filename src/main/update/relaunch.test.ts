import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { temporaryFolder } from '../testing/temporary-folder';
import { posixCommandsSuite } from '../testing/windows-skips';
import { relaunchCommand } from './relaunch';

posixCommandsSuite('relaunchCommand', () => {
  it('starts the app with its arguments only once the one restarting it has exited', async () => {
    const marker = join(temporaryFolder('relaunch-'), 'started');
    const command = relaunchCommand(process.execPath, ['-e', `require('fs').writeFileSync(${JSON.stringify(marker)}, process.argv[1])`, 'second']);
    const child = spawn(command.command, command.args, { stdio: ['pipe', 'ignore', 'ignore'] });
    const exited = new Promise((resolve) => child.once('exit', resolve));
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(existsSync(marker)).toBe(false);
    // What the restarting app's exit does to the pipe.
    child.stdin.end();
    await exited;
    expect(readFileSync(marker, 'utf8')).toBe('second');
  });
});
