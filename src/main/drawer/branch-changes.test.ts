import { execFileSync } from 'node:child_process';
import { chmodSync, mkdirSync, rmSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseDiff } from '../../shared/drawer/changes';
import { useGitTestEnvironment } from '../board/create-task-git-fixture';
import { temporaryFolder } from '../testing/temporary-folder';
import { fileLinksOnly, posixCommandsOnly } from '../testing/windows-skips';
import { readChangeDiff, readChanges } from './branch-changes';
import { VIEWER_SIZE_LIMIT } from './drawer-files';

useGitTestEnvironment();

const run = (folder: string, ...gitArguments: string[]): string => execFileSync('git', gitArguments, { cwd: folder, encoding: 'utf8' });
const write = (folder: string, name: string, text: string | Buffer): void => {
  mkdirSync(path.dirname(path.join(folder, name)), { recursive: true });
  writeFileSync(path.join(folder, name), text);
};
const commit = (folder: string, message: string): void => { run(folder, 'add', '-A'); run(folder, 'commit', '-qm', message); };

// A repository whose origin/main stands at its first commit, on a branch cut from there.
function branched(): string {
  const folder = temporaryFolder('branch-changes-');
  run(folder, 'init', '-q', '-b', 'main');
  write(folder, 'src/a.ts', 'one\ntwo\nthree\n');
  write(folder, 'gone.ts', 'x\ny\n');
  write(folder, 'kept.ts', 'same\n');
  write(folder, '.gitignore', 'out/\n');
  commit(folder, 'first');
  run(folder, 'remote', 'add', 'origin', folder);
  run(folder, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
  run(folder, 'switch', '-qc', 'fix');
  return folder;
}

const texts = async (folder: string, name: string): Promise<string[]> => {
  const diff = await readChangeDiff(folder, name);
  return 'patch' in diff ? parseDiff(diff.patch).flatMap((hunk) => hunk.lines.map((line) => `${line.kind} ${line.text}`)) : [diff.unshown];
};

describe('readChanges', () => {
  it('counts what is committed, edited, deleted and new since the branch was cut, and nothing git ignores', async () => {
    const folder = branched();
    write(folder, 'src/a.ts', 'one\n2\nthree\n');
    commit(folder, 'edit');
    write(folder, 'src/a.ts', 'one\n2\nthree\nfour\n');
    rmSync(path.join(folder, 'gone.ts'));
    write(folder, 'new/b [1].ts', 'a\nb\n');
    write(folder, 'out/built.js', 'x');
    const changes = await readChanges(folder);
    expect(changes).toMatchObject({ branch: 'fix', base: 'origin/main' });
    expect(changes?.files.sort((one, other) => one.name.localeCompare(other.name))).toEqual([
      { name: 'gone.ts', status: 'deleted', added: 0, removed: 2 },
      { name: 'new/b [1].ts', status: 'added', added: 2, removed: 0 },
      { name: 'src/a.ts', status: 'modified', added: 2, removed: 1 },
    ]);
  });

  it('leaves out what the base gained since the branch was cut', async () => {
    const folder = branched();
    run(folder, 'switch', '-q', 'main');
    write(folder, 'kept.ts', 'moved on\n');
    commit(folder, 'base moves');
    run(folder, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
    run(folder, 'switch', '-q', 'fix');
    expect((await readChanges(folder))?.files).toEqual([]);
  });

  it('compares a repository with no remote with its last commit, and one with no commit as all new', async () => {
    const folder = branched();
    run(folder, 'remote', 'remove', 'origin');
    write(folder, 'kept.ts', 'edited\n');
    expect(await readChanges(folder)).toEqual({ branch: 'fix', base: 'HEAD', files: [{ name: 'kept.ts', status: 'modified', added: 1, removed: 1 }] });
    const empty = temporaryFolder('branch-changes-');
    run(empty, 'init', '-q', '-b', 'main');
    write(empty, 'a.ts', 'a\n');
    run(empty, 'add', 'a.ts');
    expect(await texts(empty, 'a.ts')).toEqual(['added a']);
    expect(await readChanges(empty)).toEqual({ branch: 'main', base: 'HEAD', files: [{ name: 'a.ts', status: 'added', added: 1, removed: 0 }] });
  });

  it('reads a new file again only once its size or modified time has changed', async () => {
    const folder = branched();
    const file = path.join(folder, 'new.ts');
    const lines = async (): Promise<number | undefined> => (await readChanges(folder))?.files.find(({ name }) => name === 'new.ts')?.added;
    write(folder, 'new.ts', 'a\nb\n');
    utimesSync(file, 1000, 1000);
    expect(await lines()).toBe(2);
    write(folder, 'new.ts', 'abc\n');
    utimesSync(file, 1000, 1000);
    expect(await lines()).toBe(2);
    utimesSync(file, 2000, 2000);
    expect(await lines()).toBe(1);
  });

  it('answers null for a folder git does not track', async () => {
    expect(await readChanges(temporaryFolder('branch-changes-'))).toBeNull();
  });
});

describe('readChangeDiff', () => {
  it('gives a changed, a deleted and a new file\'s lines, a name git would read as a pattern included', async () => {
    const folder = branched();
    write(folder, 'src/a.ts', 'one\n2\nthree\n');
    rmSync(path.join(folder, 'gone.ts'));
    write(folder, 'new/b [1].ts', 'a\n');
    expect(await texts(folder, 'src/a.ts')).toEqual(['same one', 'removed two', 'added 2', 'same three']);
    expect(await texts(folder, 'gone.ts')).toEqual(['removed x', 'removed y']);
    expect(await texts(folder, 'new/b [1].ts')).toEqual(['added a']);
  });

  it('shows a file git was told to stop tracking as added, as the tree marks it', async () => {
    const folder = branched();
    run(folder, 'rm', '-q', '--cached', 'gone.ts');
    expect((await readChanges(folder))?.files).toEqual([{ name: 'gone.ts', status: 'added', added: 2, removed: 0 }]);
    expect(await texts(folder, 'gone.ts')).toEqual(['added x', 'added y']);
  });

  it('names a folder that is gone rather than blame git', async () => {
    const folder = path.join(temporaryFolder('branch-changes-'), 'removed');
    expect(await readChangeDiff(folder, 'a.ts')).toEqual({ unshown: expect.stringContaining(folder) });
  });

  it('says why a binary, an empty, an oversized or an unchanged file has no lines', async () => {
    const folder = branched();
    write(folder, 'bytes.bin', Buffer.from([1, 0, 2]));
    write(folder, 'empty.txt', '');
    write(folder, 'large.txt', 'x'.repeat(VIEWER_SIZE_LIMIT + 1));
    expect(await texts(folder, 'bytes.bin')).toEqual(['This file is binary, so it has no lines to show.']);
    expect(await texts(folder, 'empty.txt')).toEqual([expect.stringContaining('No line of this file changed')]);
    expect(await texts(folder, 'large.txt')).toEqual([expect.stringContaining('more than the')]);
    expect(await texts(folder, 'kept.ts')).toEqual([expect.stringContaining('Nothing in this file differs')]);
    commit(folder, 'tracked now');
    expect(await texts(folder, 'bytes.bin')).toEqual(['This file is binary, so it has no lines to show.']);
    expect(await texts(folder, 'large.txt')).toEqual([expect.stringContaining('more than the')]);
    expect(await texts(folder, 'empty.txt')).toEqual([expect.stringContaining('No line of this file changed')]);
  });

  fileLinksOnly('shows a new link as the path it holds, never the file it leads to', async () => {
    const folder = branched();
    symlinkSync('/etc/hosts', path.join(folder, 'link'));
    expect(await texts(folder, 'link')).toEqual(['added /etc/hosts']);
    chmodSync(path.join(folder, 'kept.ts'), 0o755);
    expect(await texts(folder, 'kept.ts')).toEqual([expect.stringContaining('No line of this file changed')]);
  });

  posixCommandsOnly('runs no program the repository names for its diffs', async () => {
    const folder = branched();
    write(folder, '.gitattributes', '*.ts diff=evil\n');
    run(folder, 'config', 'diff.evil.textconv', `touch ${path.join(folder, 'ran')}; cat`);
    run(folder, 'config', 'diff.external', `touch ${path.join(folder, 'ran')}`);
    write(folder, 'src/a.ts', 'one\n');
    await texts(folder, 'src/a.ts');
    expect((await readChanges(folder))?.files.map((file) => file.name)).not.toContain('ran');
  });
});
