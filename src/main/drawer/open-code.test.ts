import { chmodSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { LOCAL_SCREEN } from '../../shared/remote-host/screens';
import { temporaryFolder } from '../testing/temporary-folder';
import { posixModesOnly } from '../testing/windows-skips';
import { codeArguments, codeRefusal, codeRoot, NO_CODE } from './open-code';

describe('codeRefusal', () => {
  posixModesOnly('is null with code on the PATH, for the host\'s own window alone, and says which is missing', () => {
    const folder = temporaryFolder('open-code-');
    expect(codeRefusal(LOCAL_SCREEN, folder)).toBe(NO_CODE);
    writeFileSync(path.join(folder, 'code'), '#!/bin/sh\n');
    chmodSync(path.join(folder, 'code'), 0o755);
    expect(codeRefusal(LOCAL_SCREEN, folder)).toBeNull();
    expect(codeRefusal('screen-2', folder)?.refused).toMatch(/other machine/);
    expect(codeRefusal(LOCAL_SCREEN, folder, 'win32')?.refused).toMatch(/Windows/);
  });
});

posixModesOnly('codeRoot is the innermost folder holding the file, by real paths, or the file\'s own', () => {
  const real = (file: string) => file.replace(/^\/link/, '/data/api').replace('/data/api/docs/guide.md', '/other/guide.md').replace(/^\/data\/api(\/\.worktrees\/fix)?\/shared/, '/other/shared');
  const at = (file: string, folders = ['/link', '/data/api/.worktrees/fix', '/data']) => codeRoot(folders, file, real);
  expect(at('/data/api/src/a.ts')).toEqual({ root: '/link', name: 'src/a.ts' });
  expect(at('/data/api/.worktrees/fix/a.ts')).toEqual({ root: '/data/api/.worktrees/fix', name: 'a.ts' });
  // A project that is itself a worktree: the main checkout holds the file, by a shorter path.
  expect(at('/data/src/a.ts')).toEqual({ root: '/data', name: 'src/a.ts' });
  expect(at('/tmp', [])).toEqual({ root: '/', name: 'tmp' });
  // A file that is itself a link out of the project is still the project's.
  expect(at('/link/docs/guide.md')).toEqual({ root: '/link', name: 'docs/guide.md' });
  // So is a file under a folder that is a link out of the project.
  expect(at('/link/shared/a.ts')).toEqual({ root: '/link', name: 'shared/a.ts' });
  expect(at('/data/api/shared/a.ts', ['/link'])).toEqual({ root: '/link', name: 'shared/a.ts' });
  expect(at('/link')).toEqual({ root: '/link', name: '' });
  // A worktree's linked-out folder is the worktree's, though the file is named through the project's link.
  expect(at('/link/.worktrees/fix/shared/a.ts')).toEqual({ root: '/data/api/.worktrees/fix', name: 'shared/a.ts' });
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
