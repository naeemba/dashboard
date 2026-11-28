import { mkdirSync, realpathSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { linkWriteTarget } from './link-chain';
import { temporaryFolder } from '../testing/temporary-folder';
import { posixModesOnly } from '../testing/windows-skips';

describe('linkWriteTarget', () => {
  it('is the path itself when it is no link, folder there or not', () => {
    const folder = realpathSync(temporaryFolder('link-chain-'));
    for (const file of [join(folder, 'settings.json'), join(folder, 'not-yet', 'settings.json')]) {
      expect(linkWriteTarget(file)).toEqual({ path: file });
    }
  });

  posixModesOnly('is the end of a two-hop chain, whether the end file is there or not', () => {
    // Resolved, as on macOS the temporary folder is under /var, a link to /private/var.
    const folder = realpathSync(temporaryFolder('link-chain-'));
    const end = join(folder, 'end.json');
    symlinkSync(end, join(folder, 'middle'));
    symlinkSync(join(folder, 'middle'), join(folder, 'link'));
    expect(linkWriteTarget(join(folder, 'link'))).toEqual({ path: end });
    writeFileSync(end, '{}');
    expect(linkWriteTarget(join(folder, 'link'))).toEqual({ path: end });
  });

  posixModesOnly('refuses a two-hop chain whose end folder is not there, naming the end', () => {
    // Resolved, as on macOS the temporary folder is under /var, a link to /private/var.
    const folder = realpathSync(temporaryFolder('link-chain-'));
    const end = join(folder, 'dotfiles', 'settings.json');
    symlinkSync(end, join(folder, 'middle'));
    symlinkSync(join(folder, 'middle'), join(folder, 'link'));
    expect(linkWriteTarget(join(folder, 'link'))).toEqual({ refused: `it links to ${end}, whose folder is not there` });
    mkdirSync(join(folder, 'dotfiles'));
    expect(linkWriteTarget(join(folder, 'link'))).toEqual({ path: end });
  });
});
