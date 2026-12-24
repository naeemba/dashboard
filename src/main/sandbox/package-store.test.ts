import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { expect, it } from 'vitest';
import { useGitTestEnvironment } from '../board/create-task-git-fixture';
import { describeInSandbox, makeWorld, missingForSandbox, ran, write } from './sandbox-fixture';

// An install with the person's kind of store: pnpm's own, with a second project already linked to it.
useGitTestEnvironment();
const missing = missingForSandbox() ?? (spawnSync('pnpm', ['--version']).status === 0 ? null : 'pnpm is not installed');

describeInSandbox('an install in the sandbox', () => {
  it('takes packages from the person\'s store, and leaves the other project as it was', async () => {
    const world = makeWorld();
    const store = path.join(world.base, 'store');
    mkdirSync(store);
    write(path.join(world.base, 'tar/package/package.json'), '{"name":"dependency","version":"1.0.0"}');
    write(path.join(world.base, 'tar/package/index.js'), 'the package\n');
    execFileSync('tar', ['-czf', '../dependency.tgz', 'package'], { cwd: path.join(world.base, 'tar') });
    for (const project of [world.otherProject, world.worktree]) {
      copyFileSync(path.join(world.base, 'dependency.tgz'), path.join(project, 'dependency.tgz'));
      write(path.join(project, 'package.json'), '{"name":"project","dependencies":{"dependency":"file:dependency.tgz"}}');
    }
    const install = ['install', '--offline', '--ignore-workspace', '--store-dir', store];
    execFileSync('pnpm', install, { cwd: world.otherProject, stdio: 'ignore' });
    const [theirs, ours] = [world.otherProject, world.worktree].map((project) => path.join(project, 'node_modules/dependency/index.js'));
    expect(statSync(theirs).nlink).toBeGreaterThan(1);

    // The package managers this machine has, which the world's own home has none of.
    const environment = { ...world.request('worker').environment, COREPACK_HOME: process.env.COREPACK_HOME ?? path.join(homedir(), '.cache/node/corepack') };
    const { output, code } = await ran(world, world.request('worker', {}, { moreFolders: [store], environment }), `pnpm ${install.join(' ')} && echo changed >> node_modules/dependency/index.js`);
    expect(code, output).toBe(0);
    expect(readFileSync(ours, 'utf8')).toBe('the package\nchanged\n');
    // Each open folder is a mount of its own and no link crosses one, so pnpm copied the file.
    expect(statSync(ours).nlink).toBe(1);
    expect(readFileSync(theirs, 'utf8')).toBe('the package\n');
  });
}, missing);
