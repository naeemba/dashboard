import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { temporaryFolder } from '../testing/temporary-folder';
import { posixCommandsSuite } from '../testing/windows-skips';
import { probe, stopScope, writeNew } from './launch-scopes';
import { DEFAULT_AGENT_CAPS } from '../../shared/settings/agent-caps';
import { scopedCommand } from './scope';
import { scopeRefusal } from './scope-support';

posixCommandsSuite('probe', () => {
  it('answers what a command printed, trimmed', async () => {
    await expect(probe('sh', ['-c', 'echo " running "'])).resolves.toBe('running');
  });

  it('answers what a failing command printed, as is-system-running prints degraded', async () => {
    await expect(probe('sh', ['-c', 'echo degraded; exit 1'])).resolves.toBe('degraded');
  });

  it('answers nothing for a program that is not there', async () => {
    await expect(probe('no-such-program-for-a-scope-probe', [])).resolves.toBeNull();
  });
});

describe('writeNew', () => {
  it('writes a file and its folder, and never over one that is there', () => {
    const file = path.join(temporaryFolder('slices-'), 'systemd', 'user', 'agents.slice');
    expect(writeNew(file, 'first')).toBe(true);
    expect(writeNew(file, 'second')).toBe(false);
    expect(readFileSync(file, 'utf8')).toBe('first');
  });
});

// Only where a user manager answers: a CI runner's Linux has no session bus to ask.
const managerUp = process.platform === 'linux'
  && scopeRefusal('present', await probe('systemctl', ['--user', 'is-system-running'])) === null;

describe.skipIf(!managerUp)('stopScope', () => {
  it('takes a scope that is already gone as stopped', async () => {
    await expect(stopScope('no-such-unit-for-a-scope-stop-test.scope')).resolves.toBeUndefined();
  });

  it('has ended a scope whose program ignores SIGTERM by the time it answers', async () => {
    const scoped = scopedCommand(
      { kind: 'shell', id: 'stop-scope-test', projectPath: '/', file: '/bin/sh', args: ['-c', 'trap "" TERM; echo ready; while :; do sleep 1; done'], environment: {} },
      { available: true, suffix: () => randomUUID().slice(0, 8), taken: () => false, agentCaps: () => DEFAULT_AGENT_CAPS },
    );
    const unit = scoped.unit ?? '';
    const running = spawn(scoped.file, scoped.args, { stdio: ['ignore', 'pipe', 'ignore'] });
    try {
      // Stopped before the trap is set, the shell would end at SIGTERM and prove nothing.
      await once(running.stdout, 'data');
      await stopScope(unit);
      // `failed` is a scope systemd had to SIGKILL, until it is collected.
      expect(['inactive', 'failed']).toContain(await probe('systemctl', ['--user', 'is-active', unit]));
    } finally {
      await probe('systemctl', ['--user', 'kill', '--signal=SIGKILL', unit]);
    }
  }, 15_000);
});
