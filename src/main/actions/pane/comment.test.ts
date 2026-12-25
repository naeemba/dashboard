import { describe, expect, it } from 'vitest';
import { bind } from '../action';
import { paneComment, type PaneCommentPorts } from './comment';

function commenter(overrides: Partial<PaneCommentPorts> = {}) {
  const done: unknown[] = [];
  const comment = bind(paneComment, {
    projectPath: () => '/work/api',
    agentAtWorkIn: (root) => (root === '/work/api.fix' ? '2:3' : undefined),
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
