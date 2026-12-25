import { describe, expect, it } from 'vitest';
import { bind } from '../action';
import { paneComment, type PaneCommentPorts } from './comment';

function commenter(overrides: Partial<PaneCommentPorts> = {}) {
  const done: unknown[] = [];
  const comment = bind(paneComment, {
    projectPath: () => '/work/api',
    agentsAtWorkIn: (root) => (root === '/work/api.fix' ? ['2:3'] : []),
    prompt: (id, text) => { done.push([id, text]); return null; },
    checkFolder: async (_project, folder) => (folder === '/etc' ? { refused: 'not a worktree' } : { worktree: folder }),
    open: async (input) => { done.push(input); return { output: 'started', index: 4 }; },
    ...overrides,
  });
  return { comment, done };
}

describe('pane.comment', () => {
  it('types the comments to the agent in the folder as they are, asking for no report to main', async () => {
    const { comment, done } = commenter();
    expect(await comment.call({ slot: 2, root: '/work/api.fix', text: 'why?', start: true })).toEqual({ output: 'typed into 2:3', pane: '2:3' });
    expect(done).toEqual([['2:3', 'why?']]);
  });

  it('types to the focused one of several agents there, and guesses at none', async () => {
    const { comment, done } = commenter({ agentsAtWorkIn: () => ['2:1', '2:2'] });
    expect(await comment.call({ slot: 2, root: '/w', text: 'why?', focused: '2:2' })).toMatchObject({ pane: '2:2' });
    expect(await comment.call({ slot: 2, root: '/w', text: 'why?', focused: '2:0' })).toEqual({
      refused: 'terminal 2 and terminal 3 are at work there: focus the one to send them to first',
    });
    expect(done).toEqual([['2:2', 'why?']]);
  });

  it('takes this page\'s agent over another page\'s, and names the project of one that is elsewhere', async () => {
    const projectPath = (slot: number): string => (slot === 2 ? '/work/api' : '/work/api.fix');
    const mixed = commenter({ projectPath, agentsAtWorkIn: () => ['1:2', '2:2'] });
    expect(await mixed.comment.call({ slot: 2, root: '/w', text: 'why?', focused: '2:0' })).toEqual({ output: 'typed into 2:2', pane: '2:2' });
    const away = commenter({ projectPath, agentsAtWorkIn: () => ['1:2'] });
    expect(await away.comment.call({ slot: 2, root: '/w', text: 'why?' })).toMatchObject({ pane: '1:2', project: 'api.fix' });
    const several = commenter({ projectPath, agentsAtWorkIn: () => ['1:1', '1:2', '1:3'] });
    expect(await several.comment.call({ slot: 2, root: '/w', text: 'why?', focused: '2:1' })).toEqual({
      refused: 'terminal 2 · api.fix, terminal 3 · api.fix and terminal 4 · api.fix are at work there: send them from that project\'s own tab, the one to send them to focused',
    });
    expect(several.done).toEqual([]);
  });

  it('passes on why nothing was typed', async () => {
    const { comment } = commenter({ prompt: () => 'a review is starting' });
    expect(await comment.call({ slot: 2, root: '/work/api.fix', text: 'why?' })).toEqual({ refused: 'a review is starting' });
  });

  it('starts nobody unasked, and one on the comments when asked', async () => {
    const { comment, done } = commenter();
    expect(await comment.call({ slot: 2, root: '/work/api.new', text: 'why?' })).toMatchObject({ nobody: true });
    expect(done).toEqual([]);
    expect(await comment.call({ slot: 2, root: '/work/api.new', text: 'why?', start: true })).toEqual({ output: 'started', index: 4 });
    expect(done).toEqual([{ slot: 2, directory: '/work/api.new', kind: 'claude', prompt: 'why?' }]);
  });

  it('refuses a folder that is not the project\'s, a start refused, and no comments', async () => {
    const { comment, done } = commenter({ open: async () => ({ refused: 'the page is closed' }) });
    expect(await comment.call({ slot: 2, root: '/etc', text: 'why?', start: true })).toEqual({ refused: 'not a worktree' });
    expect(await comment.call({ slot: 2, root: '/work/api.new', text: 'why?', start: true })).toEqual({ refused: 'the page is closed' });
    expect(await comment.call({ slot: 2, root: '/work/api.new', text: '' })).toHaveProperty('refused');
    expect(done).toEqual([]);
  });

  it('starts nobody for a page that has closed', async () => {
    const { comment } = commenter({ projectPath: () => undefined });
    expect(await comment.call({ slot: 2, root: '/work/api.new', text: 'why?', start: true })).toHaveProperty('refused');
  });
});
