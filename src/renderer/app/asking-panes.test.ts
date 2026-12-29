import { describe, expect, it } from 'vitest';
import { askingPanes, createAskingChange } from './asking-panes';

type Pages = Parameters<ReturnType<typeof createAskingChange>>[0];
const page = (path: string, ...panes: Pages[number]['panes']): Pages[number] => ({ project: { path }, panes });

describe('askingPanes', () => {
  it('is the panes whose bell rings or whose agent is blocked, and none for a project with no page', () => {
    const api = page('/work/api', { index: 0, bell: 'quiet' }, { index: 1, bell: 'waiting' }, { index: 2, bell: 'quiet', mark: 'blocked' }, { index: 3, bell: 'quiet', mark: 'done' });
    expect([...askingPanes(api)]).toEqual([1, 2]);
    expect([...askingPanes(undefined)]).toEqual([]);
  });
});

describe('createAskingChange', () => {
  it('says once that a pane started or stopped asking, on whichever project', () => {
    const isChanged = createAskingChange();
    const quiet = [page('/work/api', { index: 1, bell: 'quiet' }), page('/work/web', { index: 1, bell: 'quiet' })];
    const asking = [quiet[0], page('/work/web', { index: 1, bell: 'quiet', mark: 'blocked' })];
    expect([quiet, asking, asking, quiet].map((pages) => isChanged(pages))).toEqual([false, true, false, true]);
  });
});
