import { describe, expect, it } from 'vitest';
import { neighboursCaveat, neighboursPrompt, worktreeNeighbours } from './worktree-neighbours';

const held = (projectPath: string) => ({ worktreePath: `${projectPath}.worktrees/x`, projectPath });

describe('worktreeNeighbours', () => {
  it('names the other live workers in throwaways of the same project, not itself, a dead one or another project', () => {
    const throwaways: [string, ReturnType<typeof held>][] = [
      ['2:1', held('/work/api')], ['2:2', held('/work/api')], ['2:3', held('/work/api')], ['3:1', held('/work/web')],
    ];
    const about = (id: string) => (id === '2:2' ? 'fix the avatar' : undefined);
    expect(worktreeNeighbours('2:1', '/work/api', throwaways, (id) => id !== '2:3', about)).toEqual([{ id: '2:2', about: 'fix the avatar' }]);
  });
});

describe('neighbours text', () => {
  it('says nothing with nobody beside it', () => {
    expect(neighboursPrompt([])).toBe('');
    expect(neighboursCaveat([])).toBe('');
  });

  it('names each, with its task when known, and asks for a pull and the commit', () => {
    const neighbours = [{ id: '2:2', about: 'fix the avatar' }, { id: '2:3', about: undefined }];
    expect(neighboursPrompt(neighbours)).toBe(
      '\n\nOthers at work in worktrees of this project: 2:2 (fix the avatar), 2:3. Pull before you push, and tell main the commit you pushed.',
    );
    expect(neighboursCaveat(neighbours)).toBe(' (others at work: 2:2 (fix the avatar), 2:3; told to pull before it pushes and name the commit it pushed)');
  });
});
