import { chmodSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';
import { temporaryFolder } from '../testing/temporary-folder';
import { missingSandbox } from './missing-sandbox';
import { NO_SANDBOX_ON_WINDOWS } from './sandbox-request';

it('names what a machine lacks for a sandbox', () => {
  const folder = temporaryFolder('missing-sandbox-');
  expect(missingSandbox('win32', folder)).toBe(NO_SANDBOX_ON_WINDOWS);
  expect(missingSandbox('darwin', folder)).toBeNull();
  expect(missingSandbox('linux', folder)).toBe('The sandbox cannot start: bwrap, socat, rg not installed.');
  for (const name of ['bwrap', 'socat', 'rg']) {
    writeFileSync(path.join(folder, name), '');
    chmodSync(path.join(folder, name), 0o755);
  }
  expect(missingSandbox('linux', folder)).toBeNull();
});
