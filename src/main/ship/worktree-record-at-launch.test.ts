import { chmodSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect } from 'vitest';
import { temporaryFolder } from '../testing/temporary-folder';
import { posixModesOnly } from '../testing/windows-skips';
import { worktreeRecordAtLaunch } from './worktree-record-at-launch';

posixModesOnly('stops the launch on a record it cannot read, and leaves the file as it was', () => {
  const file = path.join(temporaryFolder('record-'), 'worktrees.json');
  writeFileSync(file, '["a record"]');
  chmodSync(file, 0o000);
  const stop = (title: string, detail: string): never => { throw new Error(`${title}: ${detail}`); };
  expect(() => worktreeRecordAtLaunch(file, stop)).toThrow(`Dashboard cannot read its worktree record: ${file}`);
  chmodSync(file, 0o600);
  expect(readFileSync(file, 'utf8')).toBe('["a record"]');
});
