import { describe, expect, it, vi } from 'vitest';
import { createJumps } from './jumps';
import type { Need } from '../../shared/manager/needs-you';
import type { Page } from '../app/page';
import { PANEL_INDEX } from '../../shared/panes/terminals';

// page.ts builds terminals, which need a browser; the jumps only need it to switch a page's view.
vi.mock('../app/page', () => ({
  showMode: (page: { mode: string }, mode: string) => {
    page.mode = mode;
  },
}));

function fakePage(slot: number, path: string) {
  const aimAt = vi.fn();
  const page = { slot, project: { path }, mode: 'terminals', focused: 0, board: { aimAt } } as unknown as Page;
  return { page, aimAt };
}

function setup() {
  const api = fakePage(1, '/api');
  const web = fakePage(2, '/web');
  const shown: number[] = [];
  const opened: string[] = [];
  const showPanel = vi.fn();
  const jumps = createJumps({
    pages: () => [api.page, web.page], showPage: (position) => shown.push(position), showPanel, openExternal: (url) => opened.push(url),
    openJobLog: (id, log) => opened.push(`${id} ${log}`),
  });
  return { api, web, shown, opened, showPanel, jumps };
}

const need = (target: Need['target'], projectPath = '/web', slot = 2): Need => ({
  kind: target.kind === 'card' ? 'review' : 'asking', slot, project: 'web', projectPath, subject: 'x', since: 0, target,
});

describe('jumpToNeed', () => {
  it('lands on the card on its project\'s board for a card item', () => {
    const { web, shown, jumps } = setup();
    expect(jumps.jumpToNeed(need({ kind: 'card', cardId: 'a' }))).toBe('');
    expect(web.aimAt).toHaveBeenCalledWith('a');
    expect(web.page.mode).toBe('board');
    expect(shown).toEqual([1]);
  });

  it('lands on the pane for a pane item, without touching the board', () => {
    const { web, shown, jumps } = setup();
    expect(jumps.jumpToNeed(need({ kind: 'pane', index: 3 }))).toBe('');
    expect(web.aimAt).not.toHaveBeenCalled();
    expect(web.page.mode).toBe('terminals');
    expect(web.page.focused).toBe(3);
    expect(shown).toEqual([1]);
  });

  it('opens the terminal panel over its page, leaving the pane that had the keyboard there', () => {
    const { web, shown, showPanel, jumps } = setup();
    web.page.focused = 3;
    jumps.goToPane(2, PANEL_INDEX);
    expect(shown).toEqual([1]);
    expect(showPanel).toHaveBeenCalledOnce();
    expect(web.page.focused).toBe(3);
    jumps.goToPane(2, 1);
    expect(showPanel).toHaveBeenCalledOnce();
  });

  it('lands on the pane working a red pull request\'s card, and opens the pull request when none does', () => {
    const { web, shown, opened, jumps } = setup();
    const url = 'https://github.com/o/r/pull/31';
    expect(jumps.jumpToNeed(need({ kind: 'pull-request', cardId: 'a', url, pane: 3 }))).toBe('');
    expect(web.page.focused).toBe(3);
    expect(opened).toEqual([]);
    expect(jumps.jumpToNeed(need({ kind: 'pull-request', cardId: 'a', url, pane: null }))).toBe('');
    expect(opened).toEqual([url]);
    expect(shown).toEqual([1]);
  });

  it('lands on the pane that ran a failed job, and opens its log when that pane has gone', () => {
    const { web, shown, opened, jumps } = setup();
    expect(jumps.jumpToNeed(need({ kind: 'job', id: 'j1', log: '/logs/j1.log', pane: 2 }))).toBe('');
    expect(web.page.focused).toBe(2);
    expect(opened).toEqual([]);
    expect(jumps.jumpToNeed(need({ kind: 'job', id: 'j1', log: '/logs/j1.log', pane: null }))).toBe('');
    expect(opened).toEqual(['j1 /logs/j1.log']);
    expect(shown).toEqual([1]);
  });

  it('says so, and goes nowhere, for a card in a project that is not open', () => {
    const { shown, jumps } = setup();
    expect(jumps.jumpToNeed(need({ kind: 'card', cardId: 'a' }, '/closed'))).toBe('That project is not open');
    expect(shown).toEqual([]);
  });
});
