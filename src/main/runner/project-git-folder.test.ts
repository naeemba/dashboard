import { mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';
import { realPlace } from '../app/real-path';
import { git, useGitTestEnvironment } from '../board/create-task-git-fixture';
import { temporaryFolder } from '../testing/temporary-folder';
import { runnerSuite } from '../testing/windows-skips';
import type { Rows } from '../records/state';
import { projectGitFolder } from './project-git-folder';

useGitTestEnvironment();

function kept() {
  let rows: Rows = {};
  return { read: () => ({ ...rows }), write: (next: Rows) => { rows = next; } };
}
function repository(folder: string): string {
  mkdirSync(folder, { recursive: true });
  git(folder, 'init', '--quiet');
  return realPlace(path.join(folder, '.git'));
}

runnerSuite('a project\'s own git folder', () => {
  it('is the one inside it, however often it is made anew', async () => {
    const project = temporaryFolder('git-folder-');
    const rows = kept();
    expect(await projectGitFolder(project, rows)).toBeNull();
    const own = repository(project);
    expect(await projectGitFolder(project, rows)).toBe(own);
  });

  it('is none for a project that had none, whatever `.git` comes to name', async () => {
    const base = temporaryFolder('git-folder-');
    const [project, other] = ['project', 'other'].map((name) => path.join(base, name));
    mkdirSync(project);
    const theirs = repository(other);
    const rows = kept();
    expect(await projectGitFolder(project, rows)).toBeNull();
    writeFileSync(path.join(project, '.git'), `gitdir: ${theirs}\n`);
    expect(await projectGitFolder(project, rows)).toBeNull();
  });

  it('is kept for each of two projects started at once', async () => {
    const rows = kept();
    const projects = [temporaryFolder('git-folder-'), temporaryFolder('git-folder-')];
    projects.forEach(repository);
    await Promise.all(projects.map((project) => projectGitFolder(project, rows)));
    expect(Object.keys(rows.read())).toHaveLength(2);
  });

  it('stays what it was when `.git` comes to name another project\'s', async () => {
    const base = temporaryFolder('git-folder-');
    const [project, other, apart] = ['project', 'other', 'apart'].map((name) => path.join(base, name));
    repository(project);
    const theirs = repository(other);
    renameSync(path.join(project, '.git'), apart);
    writeFileSync(path.join(project, '.git'), `gitdir: ${apart}\n`);
    const rows = kept();
    // A git folder kept apart, believed the first time.
    expect(await projectGitFolder(project, rows)).toBe(realPlace(apart));
    writeFileSync(path.join(project, '.git'), `gitdir: ${theirs}\n`);
    expect(await projectGitFolder(project, rows)).toBe(realPlace(apart));
    rmSync(path.join(project, '.git'));
    expect(await projectGitFolder(project, rows)).toBe(realPlace(apart));
  });
});
