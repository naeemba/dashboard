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
async function says(plant: (gitFolder: string, folder: string) => void, folder = temporaryFolder('outside-'), hidden: string[] = []): Promise<string> {
  const own = temporaryFolder('outside-own-');
  git(folder, 'init', '--quiet');
  git(folder, 'commit', '--quiet', '--allow-empty', '-m', 'one');
  const head = git(folder, 'rev-parse', 'HEAD');
  const gitFolder = git(folder, 'rev-parse', '--absolute-git-dir');
  write(path.join(own, 'key'), SECRET);
  plant(gitFolder, path.join(own, 'key'));
  const repository = await outsideRepository({ folder, gitFolder, objectsOf: gitFolder, hidden, isGitOpen: false, own, environment: { PATH: process.env.PATH ?? '' } });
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

  // Each file is small enough that a git with no limit would only make the test fail.
  it.runIf(process.platform === 'linux').concurrent('is refused, with the reason, where git would use up the memory', async () => {
    await expect(says((gitFolder) => {
      const list = path.join(gitFolder, 'objects/info/alternates');
      write(list, '');
      truncateSync(list, 1024 ** 3);
    })).rejects.toThrow('within the app\'s limits');
  });

  it.concurrent('is refused where settings include each other over and over', async () => {
    await expect(says((gitFolder) => {
      git(path.dirname(gitFolder), 'config', 'include.path', '../level-0');
      for (let level = 0; level < 9; level += 1) write(path.join(gitFolder, `../level-${level}`), `[include]\n${`\tpath = level-${level + 1}\n`.repeat(12)}`);
      write(path.join(gitFolder, '../level-9'), '[a]\n\tb = c\n');
    })).rejects.toThrow('included over and over');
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
    expect(await says(() => undefined, second, [first])).not.toContain('borrowed');
    // The folder above both is hidden: only the project itself is opened below it.
    expect(await says(() => undefined, second, [path.dirname(second)])).not.toContain('borrowed');
  });

  it('reads those a link in the folder of objects leads to, but for hidden ones', async () => {
    const linked = async (isHidden: boolean): Promise<string> => {
      const [first, second] = [temporaryFolder('outside-first-'), temporaryFolder('outside-second-')];
      git(first, 'init', '--quiet');
      git(first, 'commit', '--quiet', '--allow-empty', '-m', 'linked');
      git(first, 'repack', '--quiet', '-a', '-d');
      rmSync(second, { recursive: true });
      git(first, 'clone', '--quiet', '--shared', first, second);
      return says((gitFolder) => {
        rmSync(path.join(gitFolder, 'objects/info/alternates'));
        rmSync(path.join(gitFolder, 'objects/pack'), { recursive: true });
        symlinkSync(path.join(first, '.git/objects/pack'), path.join(gitFolder, 'objects/pack'));
      }, second, isHidden ? [first] : []);
    };
    expect(await linked(false)).toBe('one\nlinked\n');
    expect(await linked(true)).not.toContain('linked');
  });

  it('reads the project\'s own below a hidden folder, and none hidden in the project', async () => {
    const folder = temporaryFolder('outside-');
    expect(await says(() => undefined, folder, [path.dirname(folder)])).toBe('one\n');
    expect(await says(() => undefined, folder, [path.dirname(folder), path.join(folder, '.git/objects')])).not.toContain('one\n');
  });

  it('reads the project\'s own where its git folder is elsewhere below a hidden folder', async () => {
    const [folder, elsewhere] = [temporaryFolder('outside-'), temporaryFolder('outside-git-')];
    git(folder, 'init', '--quiet', '--separate-git-dir', path.join(elsewhere, 'kept'));
    expect(await says(() => undefined, folder, [path.dirname(folder)])).toBe('one\n');
  });
});
