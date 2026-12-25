import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { agentPlace } from './agent-place';

const known = {
  projects: ['/work/api', '/work/api/tools', '/work/web'],
  worktreeRoots: (project: string) => (project === '/work/web' ? ['/work/web/.worktrees'] : [`${project}.worktrees`]),
  managerFolder: '/home/ann/.dashboard',
};

describe('the place of an agent', () => {
  it('is main\'s in a project, the nearest one', () => {
    expect(agentPlace('/work/api/src', known)).toEqual({ project: '/work/api', role: { role: 'main', project: '/work/api' } });
    expect(agentPlace('/work/api/tools', known)).toMatchObject({ project: '/work/api/tools' });
  });

  it('is a worker\'s in a worktree, wherever in it and wherever the project keeps them', () => {
    expect(agentPlace('/work/api.worktrees/fix/src', known)).toEqual({ project: '/work/api', role: { role: 'worker', worktree: path.join('/work/api.worktrees', 'fix') } });
    expect(agentPlace('/work/web/.worktrees/fix', known)).toMatchObject({ role: { role: 'worker', worktree: path.join('/work/web/.worktrees', 'fix') } });
  });

  it('is the manager\'s in its own folder', () => {
    expect(agentPlace('/home/ann/.dashboard', known)).toMatchObject({ role: { role: 'manager' } });
  });

  it('is nowhere else', () => {
    expect(agentPlace('/work/apis', known)).toEqual({ refused: expect.stringContaining('Open the project first') as string });
    expect(agentPlace('/work/api.worktrees', known)).toHaveProperty('refused');
  });
});
