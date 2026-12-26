import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';
import { launchPaneHost, paneHost } from './pane-host-client';
import { hostSocketIn } from './pane-host-fixture';
import { temporaryFolder } from '../testing/temporary-folder';
import { posixCommandsSuite } from '../testing/windows-skips';
import { NODE_TOO_OLD, NODE_TOO_OLD_EXIT } from '../runner/runner-node';

// More tries than a test may last: one that still waited for the host would time out.
const FAR_TOO_MANY = 10_000;

// What the person is told once the pane host started through `shell` is given up on.
async function toldOf(shell: string | undefined, connectTries = FAR_TOO_MANY): Promise<string> {
  const lost: string[] = [];
  const socketPath = hostSocketIn(temporaryFolder('pane-host-'));
  const launch = () => launchPaneHost(shell, '/host.js', socketPath, path.dirname(socketPath));
  await paneHost({ socket: socketPath, launch, connectTries, lost: (message) => lost.push(message) }).ready;
  return lost.join('\n');
}

function shellThatExits(code: number): string {
  const shell = path.join(temporaryFolder('shell-'), 'shell');
  writeFileSync(shell, `#!/bin/sh\nexit ${code}\n`, { mode: 0o755 });
  return shell;
}

posixCommandsSuite('a pane host that cannot start', () => {
  it('is not waited for with no $SHELL to start it through', async () => {
    expect(await toldOf(undefined)).toBe('The pane host could not start: $SHELL is not set; shells die with the app this run');
  });

  it('is not waited for when its program is not there', async () => {
    expect(await toldOf('/nowhere/zsh')).toBe('The pane host could not start: /nowhere/zsh was not found; shells die with the app this run');
  });

  it('is not waited for when its program may not be run', async () => {
    expect(await toldOf(temporaryFolder('no-shell-'))).toContain('could not start: spawn ');
  });

  it('is not waited for when the login shell finds no node', async () => {
    const shell = shellThatExits(127);
    expect(await toldOf(shell)).toContain(`could not start: ${shell} found no node on its PATH;`);
  });

  it('names the version needed when the runner left for an old node', async () => {
    expect(await toldOf(shellThatExits(NODE_TOO_OLD_EXIT))).toContain(`could not start: ${NODE_TOO_OLD};`);
  });

  it('is not waited for once it has failed', async () => {
    const shell = shellThatExits(1);
    expect(await toldOf(shell)).toContain(`could not start: ${shell} ended with 1 and nothing answers at `);
  });

  // It found another host answering at its address (claimHostSocket), so the next try should reach that one.
  it('is waited for when it left without failing', async () => {
    expect(await toldOf(shellThatExits(0), 2)).toContain('No pane host answered');
  });
});
