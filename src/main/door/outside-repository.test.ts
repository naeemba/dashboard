import { spawnSync } from 'node:child_process';
import { rmSync, symlinkSync, truncateSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';
import { git, useGitTestEnvironment } from '../board/create-task-git-fixture';
import { write } from '../sandbox/sandbox-fixture';
import { temporaryFolder } from '../testing/temporary-folder';
import { posixCommandsSuite } from '../testing/windows-skips';
import { outsideRepository } from './outside-repository';

useGitTestEnvironment();

const SECRET = '-----BEGIN KEY-----\nc2VjcmV0\n';

// What git says outside about the commits of `folder`, once `plant` was at its git folder.
async function says(plant: (gitFolder: string, folder: string) => void, folder = temporaryFolder('outside-')): Promise<string> {
  const own = temporaryFolder('outside-own-');
  git(folder, 'init', '--quiet');
  git(folder, 'commit', '--quiet', '--allow-empty', '-m', 'one');
  const head = git(folder, 'rev-parse', 'HEAD');
  const gitFolder = path.join(folder, '.git');
  write(path.join(own, 'key'), SECRET);
  plant(gitFolder, path.join(own, 'key'));
  const repository = await outsideRepository({ folder, gitFolder, objectsOf: gitFolder, isGitOpen: false, own, environment: { PATH: process.env.PATH ?? '' } });
  const { stdout, stderr } = spawnSync('git', ['log', '--format=%s', head], { cwd: repository.folder, env: repository.environment, encoding: 'utf8' });
  repository.remove();
  return stdout + stderr;
}

posixCommandsSuite('the repository outside', () => {
  it('prints nothing of a file an agent linked where git keeps its own', async () => {
    expect(await says((gitFolder, key) => symlinkSync(key, path.join(gitFolder, 'shallow')))).toBe('one\n');
    expect(await says((gitFolder) => write(path.join(gitFolder, 'shallow'), SECRET))).toBe('one\n');
    expect(await says((gitFolder, key) => symlinkSync(key, path.join(gitFolder, 'objects/info/alternates')))).toBe('one\n');
    expect(await says((gitFolder) => write(path.join(gitFolder, 'objects/info/alternates'), SECRET))).toBe('one\n');
  });

  it('is not kept busy by lists without an end', async () => {
    expect(await says((gitFolder) => {
      const list = path.join(gitFolder, 'objects/info/alternates');
      write(list, '');
      truncateSync(list, 5 * 1024 ** 2);
    })).toBe('one\n');
    expect(await says((gitFolder) => {
      for (let at = 0; at < 150; at += 1) write(path.join(gitFolder, `many/${at}/x`), '');
      write(path.join(gitFolder, 'objects/info/alternates'), Array.from({ length: 150 }, (_, at) => `../many/${at}\n`).join(''));
    })).toBe('one\n');
  });

  it('knows where a shallow clone ends', async () => {
    const [first, second] = [temporaryFolder('outside-deep-'), temporaryFolder('outside-shallow-')];
    git(first, 'init', '--quiet');
    for (const name of ['old', 'new']) git(first, 'commit', '--quiet', '--allow-empty', '-m', name);
    rmSync(second, { recursive: true });
    git(first, 'clone', '--quiet', '--depth', '1', `file://${first}`, second);
    expect(await says(() => undefined, second)).toBe('one\nnew\n');
  });

  it('reads the objects a repository borrows from another', async () => {
    const [first, second] = [temporaryFolder('outside-first-'), temporaryFolder('outside-second-')];
    git(first, 'init', '--quiet');
    git(first, 'commit', '--quiet', '--allow-empty', '-m', 'borrowed');
    rmSync(second, { recursive: true });
    git(first, 'clone', '--quiet', '--shared', first, second);
    expect(await says(() => undefined, second)).toBe('one\nborrowed\n');
  });
});
