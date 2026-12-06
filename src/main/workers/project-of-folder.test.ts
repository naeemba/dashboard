import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { projectOfFolder } from './project-of-folder';

describe('projectOfFolder', () => {
  const work = path.resolve('/work');
  const api = path.join(work, 'api');
  const projects = [undefined, api, path.join(work, 'web')];
  const asGiven = (folder: string): string => folder;

  it('finds the project from its checkout, anywhere inside it, or one of its worktrees', () => {
    expect(projectOfFolder(projects, api, asGiven)).toBe(1);
    expect(projectOfFolder(projects, path.join(api, 'src'), asGiven)).toBe(1);
    expect(projectOfFolder(projects, path.join(work, 'api.worktrees', 'fix-it'), asGiven)).toBe(1);
  });

  // `/work/api-old` starts with `/work/api` and is a different folder.
  it('does not take a folder that only starts with the project\'s name', () => {
    expect(projectOfFolder(projects, path.join(work, 'api-old'), asGiven)).toBe(-1);
    expect(projectOfFolder(projects, path.resolve('/elsewhere'), asGiven)).toBe(-1);
  });

  // ~/work is a symlink to /mnt/data, and the command reports the folder it really is in.
  it('finds a project opened through a symlink', () => {
    const data = path.resolve('/mnt/data');
    const real = (folder: string): string => folder.replace(work, data);
    expect(projectOfFolder(projects, path.join(data, 'api'), real)).toBe(1);
    expect(projectOfFolder(projects, path.join(data, 'api.worktrees', 'fix-it'), real)).toBe(1);
  });
});
