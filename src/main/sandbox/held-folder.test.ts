import { mkdirSync, readdirSync, realpathSync, renameSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { temporaryFolder } from '../testing/temporary-folder';
import { inHeldFolder } from './held-folder';

describe.skipIf(process.platform !== 'linux')('a held folder', () => {
  it('stays the one it was when a link takes its place meanwhile', () => {
    const base = realpathSync(temporaryFolder('held-folder-'));
    const [folder, theirs] = ['folder', 'theirs'].map((name) => path.join(base, name));
    for (const each of [folder, theirs]) mkdirSync(each);
    inHeldFolder(folder, (held) => {
      renameSync(folder, path.join(base, 'moved'));
      symlinkSync(theirs, folder);
      writeFileSync(path.join(held, 'written'), '');
    });
    expect([readdirSync(theirs), readdirSync(path.join(base, 'moved'))]).toEqual([[], ['written']]);
  });

  it('is not one that is gone, a link, or reached through one', () => {
    const base = realpathSync(temporaryFolder('held-folder-'));
    mkdirSync(path.join(base, 'real/inner'), { recursive: true });
    symlinkSync('real', path.join(base, 'link'));
    for (const name of ['none', 'link', 'link/inner']) expect(inHeldFolder(path.join(base, name), () => true)).toBeNull();
    expect(inHeldFolder(path.join(base, 'real/inner'), () => true)).toBe(true);
  });
});
