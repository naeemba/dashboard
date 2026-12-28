import { describe, expect, it } from 'vitest';
import { newPaneControl, tabDrop, tabShape, type Tab } from './chrome-bars';

const tab = (name: string, marks: Partial<Tab> = {}): Tab =>
  ({ name, active: false, need: null, manager: false, ...marks });

describe('tabShape', () => {
  it('changes when two tabs swap places, so the buttons are rebuilt in the new order', () => {
    expect(tabShape([tab('web'), tab('api')])).not.toBe(tabShape([tab('api'), tab('web')]));
  });

  it('stays the same when only the marks change, so the buttons are kept', () => {
    expect(tabShape([tab('web'), tab('api')]))
      .toBe(tabShape([tab('web', { active: true }), tab('api', { need: 'asking' })]));
  });
});

describe('newPaneControl', () => {
  it('is the + menu on a project\'s terminals view', () => {
    expect(newPaneControl('terminals', true, false)).toBe('menu');
  });

  it('is the three buttons on the manager\'s terminals view', () => {
    expect(newPaneControl('terminals', true, true)).toBe('buttons');
  });

  it('is nothing on any other view, and on a page with no worker list', () => {
    expect(newPaneControl('board', true, false)).toBeNull();
    expect(newPaneControl('board', true, true)).toBeNull();
    expect(newPaneControl('terminals', false, false)).toBeNull();
  });
});

// Four tabs, the manager first, each 100px wide: their middles are at 50, 150, 250 and 350.
const middles = [50, 150, 250, 350];

describe('tabDrop', () => {
  it('moves a tab right, landing in front of the tab whose left half the pointer is on', () => {
    expect(tabDrop(middles, 320, 1)).toEqual({ gap: 3, target: 2 });
  });

  it('moves a tab to the end from the right half of the last tab', () => {
    expect(tabDrop(middles, 380, 1)).toEqual({ gap: 4, target: 3 });
  });

  it('moves a tab left', () => {
    expect(tabDrop(middles, 120, 3)).toEqual({ gap: 1, target: 1 });
  });

  it('never lands a tab in front of the manager', () => {
    expect(tabDrop(middles, 10, 3)).toEqual({ gap: 1, target: 1 });
  });

  it('moves nothing when let go either side of where the tab already is', () => {
    expect(tabDrop(middles, 160, 2)).toBeNull();
    expect(tabDrop(middles, 260, 2)).toBeNull();
    expect(tabDrop(middles, 10, 1)).toBeNull();
  });
});
