import { describe, expect, it } from 'vitest';
import { neighboursCaveat, worktreeNeighbours, worktreePrompt } from './worktree-neighbours';

const held = (projectPath: string) => ({ worktreePath: `${projectPath}.worktrees/x`, projectPath });

describe('worktreeNeighbours', () => {
  it('names the live workers in throwaways of the same project, not a dead one or another project', () => {
    const throwaways: [string, ReturnType<typeof held>][] = [
      ['2:1', held('/work/api')], ['2:2', held('/work/api')], ['2:3', held('/work/api')], ['3:1', held('/work/web')],
    ];
    const about = (id: string) => (id === '2:2' ? 'fix the avatar' : undefined);
    const alive = (id: string) => id === '2:2' || id === '2:3' || id === '3:1';
    const state = (id: string) => (id === '2:3' ? 'done' : 'running');
    expect(worktreeNeighbours('/work/api', throwaways, alive, about, state)).toEqual([
      { id: '2:2', about: 'fix the avatar', done: false },
      { id: '2:3', about: undefined, done: true },
    ]);
  });
});

describe('neighbours text', () => {
  it('adds nothing to a run that is not --worktree', () => {
    expect(worktreePrompt(null)).toBe('');
    expect(neighboursCaveat(null)).toBe('');
  });

  it('still asks the first worker to pull and name its commit, and tells main nothing', () => {
    expect(worktreePrompt([])).toBe(
      "\n\nOther workers may push to this project's base from worktrees of their own. Pull before you push, and tell main the commit you pushed.",
    );
    expect(neighboursCaveat([])).toBe('');
  });

  it('names each, with its task when known and done when finished, and asks for a pull and the commit', () => {
    const neighbours = [{ id: '2:2', about: 'fix the avatar', done: false }, { id: '2:3', about: undefined, done: true }, { id: '2:4', about: undefined, done: false }];
    expect(worktreePrompt(neighbours)).toBe(
      '\n\nOthers in worktrees of this project: 2:2 (fix the avatar), 2:3 (done), 2:4. Pull before you push, and tell main the commit you pushed.',
    );
    expect(neighboursCaveat(neighbours)).toBe(' (others in worktrees: 2:2 (fix the avatar), 2:3 (done), 2:4; told to pull before it pushes and name the commit it pushed)');
  });
});
