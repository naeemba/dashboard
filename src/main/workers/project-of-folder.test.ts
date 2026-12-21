import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { projectOfFolder } from './project-of-folder';
import { worktreeRoots } from '../ship/worktree-roots';

describe('projectOfFolder', () => {
  const work = path.resolve('/work');
  const api = path.join(work, 'api');
  const projects = [undefined, api, path.join(work, 'web')];
  const asGiven = (folder: string): string => folder;
  const beside = (projectPath: string): string[] => worktreeRoots(projectPath);

  it('finds the project from its checkout, anywhere inside it, or one of its worktrees', () => {
    expect(projectOfFolder(projects, api, asGiven, beside)).toBe(1);
    expect(projectOfFolder(projects, path.join(api, 'src'), asGiven, beside)).toBe(1);
    expect(projectOfFolder(projects, path.join(work, 'api.worktrees', 'fix-it'), asGiven, beside)).toBe(1);
  });

  // `worktrees: /scratch/api` in projects.yaml: a folder there is the project's, and so is one made
  // beside it before.
  it('finds the project from a worktree in the folder its projects.yaml names', () => {
    const scratch = path.resolve('/scratch/api');
    const rootsOf = (projectPath: string): string[] => worktreeRoots(projectPath, scratch);
    expect(projectOfFolder(projects, path.join(scratch, 'fix-it'), asGiven, rootsOf)).toBe(1);
    expect(projectOfFolder(projects, path.join(work, 'api.worktrees', 'old'), asGiven, rootsOf)).toBe(1);
    expect(projectOfFolder(projects, path.join(scratch, 'fix-it'), asGiven, beside)).toBe(-1);
  });

  // `/work/api-old` starts with `/work/api` and is a different folder.
  it('does not take a folder that only starts with the project\'s name', () => {
    expect(projectOfFolder(projects, path.join(work, 'api-old'), asGiven, beside)).toBe(-1);
    expect(projectOfFolder(projects, path.resolve('/elsewhere'), asGiven, beside)).toBe(-1);
  });

  // ~/work is a symlink to /mnt/data, and the command reports the folder it really is in.
  it('finds a project opened through a symlink', () => {
    const data = path.resolve('/mnt/data');
    const real = (folder: string): string => folder.replace(work, data);
    expect(projectOfFolder(projects, path.join(data, 'api'), real, beside)).toBe(1);
    expect(projectOfFolder(projects, path.join(data, 'api.worktrees', 'fix-it'), real, beside)).toBe(1);
  });
});
