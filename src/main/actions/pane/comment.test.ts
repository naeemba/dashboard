import { describe, expect, it } from 'vitest';
import { bind } from '../action';
import { commentAgent, paneComment, type PaneCommentPorts } from './comment';

const SEVERAL = 'terminal 2 and terminal 3 are at work there: focus the one they are for, then send them';

function commenter(overrides: Partial<PaneCommentPorts> = {}) {
  const done: unknown[] = [];
  const ports: PaneCommentPorts = {
    projectPath: () => '/work/api',
    agentsAtWorkIn: (root) => (root === '/work/api.fix' ? ['2:3'] : []),
    checkFolder: async (project, folder) => (folder.startsWith(project) ? { worktree: folder } : { refused: `${folder} is not in ${project}` }),
    prompt: (id, text) => { done.push([id, text]); return null; },
    ...overrides,
  };
  return { ports, comment: bind(paneComment, ports), done };
}

describe('commentAgent', () => {
  const asked = (overrides: Partial<PaneCommentPorts>, focused: string | null = null, root = '/w') =>
    commentAgent(commenter(overrides).ports, { slot: 2, root, focused });

  it('is the agent at work in the folder, else the page\'s main', async () => {
    expect(await asked({}, null, '/work/api.fix')).toEqual({ pane: '2:3' });
    expect(await asked({}, null, '/work/api.new')).toEqual({ pane: '2:0' });
  });

  it('is never the main of a page whose project the folder is not in', async () => {
    expect(await asked({}, null, '/work/shop.fix')).toEqual({ refused: '/work/shop.fix is not a folder of api any more' });
    expect(await asked({ projectPath: () => undefined }, null, '/work/api.new')).toHaveProperty('refused');
  });

  it('is the focused one of several, and none guessed at', async () => {
    const agentsAtWorkIn = () => ['2:1', '2:2'];
    expect(await asked({ agentsAtWorkIn }, '2:2')).toEqual({ pane: '2:2' });
    expect(await asked({ agentsAtWorkIn }, '2:0')).toEqual({ refused: SEVERAL });
  });

  it('is this page\'s over another page\'s, and names the project of one that is elsewhere', async () => {
    const projectPath = (slot: number): string => (slot === 2 ? '/work/api' : '/work/api.fix');
    expect(await asked({ projectPath, agentsAtWorkIn: () => ['1:2', '2:2'] }, '2:0')).toEqual({ pane: '2:2' });
    expect(await asked({ projectPath, agentsAtWorkIn: () => ['1:2'] })).toEqual({ pane: '1:2', project: 'api.fix' });
    expect(await asked({ projectPath, agentsAtWorkIn: () => ['1:1', '1:2'] })).toEqual({
      refused: 'terminal 2 · api.fix and terminal 3 · api.fix are at work there: open that project\'s own tab, the one they are for focused, then send them',
    });
  });
});

describe('pane.comment', () => {
  it('types the comments to the agent in the folder as they are, asking for no report to main', async () => {
    const { comment, done } = commenter();
    expect(await comment.call({ slot: 2, root: '/work/api.fix', text: 'why?' })).toEqual({ output: 'typed into 2:3', agent: { pane: '2:3' } });
    expect(done).toEqual([['2:3', 'why?']]);
  });

  it('types nothing to several, to a worker that has gone, or with no comments', async () => {
    const several = commenter({ agentsAtWorkIn: () => ['2:1', '2:2'] });
    expect(await several.comment.call({ slot: 2, root: '/w', text: 'why?' })).toEqual({ refused: SEVERAL });
    const { comment, done } = commenter();
    expect(await comment.call({ slot: 2, root: '/work/api.new', text: 'why?' })).toEqual({ refused: 'no agent is at work there any more' });
    expect(await comment.call({ slot: 2, root: '/work/api.fix', text: '' })).toHaveProperty('refused');
    expect([several.done, done]).toEqual([[], []]);
  });

  it('passes on why nothing was typed', async () => {
    const { comment } = commenter({ prompt: () => 'a review is starting' });
    expect(await comment.call({ slot: 2, root: '/work/api.fix', text: 'why?' })).toEqual({ refused: 'a review is starting' });
  });
});
