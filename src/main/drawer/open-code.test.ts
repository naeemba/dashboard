import { chmodSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { LOCAL_SCREEN } from '../../shared/remote-host/screens';
import { temporaryFolder } from '../testing/temporary-folder';
import { posixModesOnly } from '../testing/windows-skips';
import { codeArguments, codeRefusal, NO_CODE } from './open-code';

describe('codeRefusal', () => {
  posixModesOnly('is null with code on the PATH, for the host\'s own window alone, and says which is missing', () => {
    const folder = temporaryFolder('open-code-');
    expect(codeRefusal(LOCAL_SCREEN, folder)).toBe(NO_CODE);
    writeFileSync(path.join(folder, 'code'), '#!/bin/sh\n');
    chmodSync(path.join(folder, 'code'), 0o755);
    expect(codeRefusal(LOCAL_SCREEN, folder)).toBeNull();
    expect(codeRefusal('screen-2', folder)?.refused).toMatch(/other machine/);
  });
});

describe('codeArguments', () => {
  const file = path.join('/w/fix', 'src/a.ts');

  it('opens the folder, with the file at its line when one is named', () => {
    expect(codeArguments('/w/fix', null, null)).toEqual(['/w/fix']);
    expect(codeArguments('/w/fix', 'src/a.ts', null, () => false)).toEqual(['/w/fix', '--goto', file]);
    expect(codeArguments('/w/fix', 'src/a.ts', 12, () => false)).toEqual(['/w/fix', '--goto', `${file}:12`]);
  });

  it('opens the folder alone for a file the branch deleted', () => {
    expect(codeArguments('/w/fix', 'src/a.ts', 12, () => undefined)).toEqual(['/w/fix']);
  });

  it('opens a folder named itself, and the folder alone for a file that is gone', () => {
    const folder = temporaryFolder('open-code-folder-');
    expect(codeArguments(path.dirname(folder), path.basename(folder), null)).toEqual([folder]);
    expect(codeArguments(folder, 'gone.ts', 3)).toEqual([folder]);
  });
});
