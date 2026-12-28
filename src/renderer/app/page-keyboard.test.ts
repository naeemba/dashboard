import { afterEach, describe, expect, it, vi } from 'vitest';
import { MANAGER_SLOT } from '../../shared/manager/manager';
import { MAIN_INDEX } from '../../shared/panes/terminals';
import type { Page } from './page';
import { endZoom, enterPane, keyboardSide, takeSide, viewLostKeyboard } from './page-keyboard';

// No DOM here, so the frame is the one thing of it these read: its class names.
function fakePage(state: object = {}, frameClasses: string[] = []) {
  const classes = new Set(frameClasses);
  const classList = {
    contains: (name: string) => classes.has(name),
    remove: (...names: string[]) => names.forEach((name) => classes.delete(name)),
  };
  const refitted: number[] = [];
  const pane = (index: number) => ({ index, folded: false, fit: { fit: () => refitted.push(index) } });
  const views = { terminals: { hidden: false }, board: { hidden: false } };
  const page = {
    slot: MANAGER_SLOT + 1, mode: 'terminals', focused: MAIN_INDEX, side: 'main', lastWorker: 0, chat: {},
    panes: [pane(1), pane(2)], views, sides: { frame: { classList }, main: { hidden: false } }, ...state,
  } as unknown as Page;
  return { page, classes, views, refitted };
}

describe('keyboardSide', () => {
  it('is main\'s only where main is on screen', () => {
    expect(keyboardSide(fakePage({ mode: 'board' }).page)).toBe('main');
    expect(keyboardSide(fakePage({ mode: 'log', slot: MANAGER_SLOT }).page)).toBe('view');
    expect(keyboardSide(fakePage({ chat: null }).page)).toBe('view');
  });
});

describe('viewLostKeyboard', () => {
  afterEach(() => vi.unstubAllGlobals());
  const lost = (state: object, isOnNothing: boolean): boolean => {
    const body = {};
    vi.stubGlobal('document', { body, activeElement: isOnNothing ? body : {} });
    return viewLostKeyboard(fakePage(state).page);
  };

  it('is a view that has the keyboard with nothing in it focused', () => {
    expect(lost({ mode: 'notes', side: 'view' }, true)).toBe(true);
    expect(lost({ mode: 'notes', side: 'view' }, false)).toBe(false);
  });

  it('is never main or the workers', () => {
    expect(lost({ mode: 'notes', side: 'main' }, true)).toBe(false);
    expect(lost({ mode: 'terminals', focused: 1, side: 'view' }, true)).toBe(false);
  });
});

describe('enterPane', () => {
  it('remembers the last worker through a visit to main', () => {
    const { page } = fakePage();
    enterPane(page, 2);
    expect(page).toMatchObject({ focused: 2, side: 'view', lastWorker: 2 });
    enterPane(page, MAIN_INDEX);
    expect(page).toMatchObject({ focused: MAIN_INDEX, side: 'main', lastWorker: 2 });
  });

  it('says whether the keyboard moved', () => {
    const { page } = fakePage();
    expect(enterPane(page, 2)).toBe(true);
    expect(enterPane(page, 2)).toBe(false);
  });

  it('counts coming back to main from the view beside it as a move', () => {
    const { page } = fakePage({ mode: 'board', side: 'view' });
    expect(enterPane(page, MAIN_INDEX)).toBe(true);
  });
});

describe('takeSide', () => {
  it('returns to the worker last in on the terminals', () => {
    const { page } = fakePage({ lastWorker: 2 });
    expect(takeSide(page, 'view')).toBe(true);
    expect(page).toMatchObject({ focused: 2, side: 'view' });
  });

  it('goes to the top worker when the one last in has closed', () => {
    const { page } = fakePage({ lastWorker: 7 });
    takeSide(page, 'view');
    expect(page.focused).toBe(1);
  });

  it('leaves the keyboard with main when no worker is open', () => {
    const { page } = fakePage({ panes: [], lastWorker: 2 });
    expect(takeSide(page, 'view')).toBe(false);
    expect(page).toMatchObject({ focused: MAIN_INDEX, side: 'main' });
  });

  it('passes over a folded worker for the top open one', () => {
    const { page } = fakePage({ lastWorker: 1 });
    for (const pane of page.panes) pane.folded = pane.index === 1;
    takeSide(page, 'view');
    expect(page.focused).toBe(2);
  });

  it('leaves the keyboard with main when every worker is folded, and opens none', () => {
    const { page } = fakePage({ lastWorker: 2 });
    for (const pane of page.panes) pane.folded = true;
    expect(takeSide(page, 'view')).toBe(false);
    expect(page).toMatchObject({ focused: MAIN_INDEX, side: 'main' });
    expect(page.panes.map((pane) => pane.folded)).toEqual([true, true]);
  });

  it('changes only the side on another view', () => {
    const { page } = fakePage({ mode: 'board', lastWorker: 2 });
    expect(takeSide(page, 'view')).toBe(true);
    expect(page).toMatchObject({ focused: MAIN_INDEX, side: 'view', lastWorker: 2 });
    expect(takeSide(page, 'view')).toBe(false);
  });
});

describe('a zoom', () => {
  it('ends when the keyboard moves to the other side', () => {
    const toWorker = fakePage({}, ['zoom', 'main-zoomed']);
    enterPane(toWorker.page, 1);
    expect([...toWorker.classes]).toEqual([]);

    const toMain = fakePage({ focused: 1, side: 'view' }, ['zoom']);
    takeSide(toMain.page, 'main');
    expect([...toMain.classes]).toEqual([]);

    const toBoard = fakePage({ mode: 'board' }, ['zoom', 'main-zoomed']);
    takeSide(toBoard.page, 'view');
    expect([...toBoard.classes]).toEqual([]);
  });

  it('stays when the keyboard moves between two workers', () => {
    const { page, classes } = fakePage({ focused: 1, side: 'view' }, ['zoom']);
    enterPane(page, 2);
    expect([...classes]).toEqual(['zoom']);
  });

  it('puts back the view a zoomed main covered, and fits the panes again', () => {
    const { page, views, refitted } = fakePage({ mode: 'board' }, ['zoom', 'main-zoomed']);
    views.board.hidden = true;
    endZoom(page);
    expect(views.board.hidden).toBe(false);
    expect(refitted).toEqual([1, 2]);
  });
});
