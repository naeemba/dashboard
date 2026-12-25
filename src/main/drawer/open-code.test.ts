import { chmodSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { LOCAL_SCREEN } from '../../shared/remote-host/screens';
import { temporaryFolder } from '../testing/temporary-folder';
import { posixModesOnly } from '../testing/windows-skips';
import { codeArguments, hasCode } from './open-code';

describe('hasCode', () => {
  posixModesOnly('is true with code on the PATH, for the host\'s own window alone', () => {
    const folder = temporaryFolder('open-code-');
    expect(hasCode(LOCAL_SCREEN, folder)).toBe(false);
    writeFileSync(path.join(folder, 'code'), '#!/bin/sh\n');
    chmodSync(path.join(folder, 'code'), 0o755);
    expect(hasCode(LOCAL_SCREEN, folder)).toBe(true);
    expect(hasCode('screen-2', folder)).toBe(false);
  });
});

describe('codeArguments', () => {
  const file = path.join('/w/fix', 'src/a.ts');

  it('opens the folder, with the file at its line when one is named', () => {
    expect(codeArguments('/w/fix', null, null)).toEqual(['/w/fix']);
    expect(codeArguments('/w/fix', 'src/a.ts', null, () => true)).toEqual(['/w/fix', '--goto', file]);
    expect(codeArguments('/w/fix', 'src/a.ts', 12, () => true)).toEqual(['/w/fix', '--goto', `${file}:12`]);
  });

  it('opens the folder alone for a file the branch deleted', () => {
    expect(codeArguments('/w/fix', 'src/a.ts', 12, () => false)).toEqual(['/w/fix']);
  });
});
