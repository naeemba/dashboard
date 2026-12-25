import { chmodSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, vi } from 'vitest';
import { temporaryFolder } from '../testing/temporary-folder';
import { posixModesOnly } from '../testing/windows-skips';
import { worktreeRecordAtLaunch } from './worktree-record-at-launch';

posixModesOnly('stops the launch on a record it cannot read, and leaves the file as it was', () => {
  const file = path.join(temporaryFolder('record-'), 'worktrees.json');
  writeFileSync(file, '["a record"]');
  chmodSync(file, 0o000);
  const stop = vi.fn();
  worktreeRecordAtLaunch(file, stop);
  expect(stop).toHaveBeenCalledExactlyOnceWith(expect.any(String), expect.stringContaining(file));
  chmodSync(file, 0o600);
  expect(readFileSync(file, 'utf8')).toBe('["a record"]');
});
