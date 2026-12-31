import { describe, expect, it, vi } from 'vitest';
import type { SessionPage } from '../../shared/app/bridge';
import { MANAGER_SLOT } from '../../shared/manager/manager';
import { evenLayout } from '../../shared/panes/pane-arrangement';
import { MAIN_INDEX } from '../../shared/panes/terminals';
import { applyLayout, sessionOf } from './apply-layout';
import type { Page } from './page';

// page.ts builds terminals, which need a browser; the restore only needs it to switch a page's view.
vi.mock('./page', () => ({
  showMode: (page: { mode: string }, mode: string) => {
    page.mode = mode;
  },
  setTypedName: vi.fn(),
  typedNames: () => [],
}));

const PATH = '/api';

function fakePage(workers: number[]): Page {
  const panes = workers.map((index) => ({
    index, folded: false, typedName: null, fit: { fit: vi.fn() },
    element: { style: { setProperty: vi.fn() }, classList: { toggle: vi.fn() }, querySelector: () => null },
  }));
  return {
    slot: MANAGER_SLOT + 1, project: { path: PATH, missing: false }, mode: 'terminals', focused: MAIN_INDEX, side: 'main',
    isMainCollapsed: false, lastWorker: MAIN_INDEX, layout: evenLayout(), panes, views: {}, sides: null, element: { hidden: true }, chat: {},
  } as unknown as Page;
}

const collapsed: SessionPage = {
  path: PATH, mode: 'terminals', focused: 1, side: 'view', isMainCollapsed: true, names: [], layout: evenLayout(),
};

describe('a collapsed main', () => {
  it('is still collapsed after a restart', () => {
    const page = fakePage([1]);
    applyLayout([page], { pages: [collapsed], activeIndex: 0 });
    expect(page).toMatchObject({ focused: 1, side: 'view', isMainCollapsed: true });
    expect(sessionOf([page], page).pages[0].isMainCollapsed).toBe(true);
  });

  it('is shown again on the terminals when no worker came back', () => {
    const page = fakePage([]);
    applyLayout([page], { pages: [collapsed], activeIndex: 0 });
    expect(page.isMainCollapsed).toBe(false);
  });
});

describe('the keyboard after a restart', () => {
  it('is in main when the worker that had it did not come back', () => {
    const page = fakePage([1]);
    applyLayout([page], { pages: [{ ...collapsed, focused: 2, isMainCollapsed: false }], activeIndex: 0 });
    expect(page.focused).toBe(MAIN_INDEX);
  });
});
