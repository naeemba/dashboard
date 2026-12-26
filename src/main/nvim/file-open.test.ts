import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { fileCandidates, firstFile } from './file-open';
import { temporaryFolder } from '../testing/temporary-folder';
import { posixCommandsOnly } from '../testing/windows-skips';

describe('fileCandidates', () => {
  const tree = path.resolve('/work/tree');
  const project = path.resolve('/project');

  it('tries the live folder, then the starting folder, then the project, once each', () => {
    expect(fileCandidates('src/a.ts', [tree, undefined, project, project], '/home/me'))
      .toEqual([path.join(tree, 'src', 'a.ts'), path.join(project, 'src', 'a.ts')]);
  });

  it('reads ~/ as the home folder and an absolute path as itself', () => {
    expect(fileCandidates('~/.zshrc', [project], '/home/me')).toEqual([path.join('/home/me', '.zshrc')]);
    expect(fileCandidates('/etc/hosts', [project], '/home/me')).toEqual(['/etc/hosts']);
  });

  it('resolves ../ against each folder', () => {
    expect(fileCandidates('../b.ts', [path.join(project, 'src')], '/home/me')).toEqual([path.join(project, 'b.ts')]);
  });
});

describe('firstFile', () => {
  const root = temporaryFolder('file-open-');
  mkdirSync(path.join(root, 'folder'));
  writeFileSync(path.join(root, 'file.ts'), '');

  // A folder of the same name earlier in the list is not the file.
  it('takes the first candidate that is a file, past a folder and a missing path', () => {
    const candidates = [path.join(root, 'missing.ts'), path.join(root, 'folder'), path.join(root, 'file.ts')];
    return expect(firstFile(candidates)).resolves.toBe(path.join(root, 'file.ts'));
  });

  it('answers nothing when no candidate is a file', () => (
    expect(firstFile([path.join(root, 'folder')])).resolves.toBeUndefined()
  ));

  it('takes a folder when folders are asked for', () => (
    expect(firstFile([path.join(root, 'missing'), path.join(root, 'file.ts'), path.join(root, 'folder')], 'folder')).resolves.toBe(path.join(root, 'folder'))
  ));

  // nvim's `:drop` on a pipe waits for a writer forever, so a pipe must never reach it.
  posixCommandsOnly('passes over a pipe', () => {
    const pipe = path.join(root, 'pipe');
    execFileSync('mkfifo', [pipe]);
    return expect(firstFile([pipe])).resolves.toBeUndefined();
  });
});
