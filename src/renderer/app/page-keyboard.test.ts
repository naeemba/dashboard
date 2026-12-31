import { afterEach, describe, expect, it, vi } from 'vitest';
import { MANAGER_SLOT } from '../../shared/manager/manager';
import { evenLayout } from '../../shared/panes/pane-arrangement';
import { MAIN_INDEX } from '../../shared/panes/terminals';
import type { Page } from './page';
import { endZoom, enterPane, keyboardSide, landCollapsedOnWorker, setMainCollapsed, takeSide, toggleFold, toggleZoom, viewLostKeyboard } from './page-keyboard';

function fakeClassList(classes = new Set<string>()) {
  return {
    contains: (name: string) => classes.has(name),
    add: (name: string) => { classes.add(name); },
    remove: (...names: string[]) => names.forEach((name) => classes.delete(name)),
    toggle: (name: string, isOn = !classes.has(name)) => {
      if (isOn) classes.add(name); else classes.delete(name);
      return isOn;
    },
  };
}

// No DOM here, so the elements are stand-ins with only what these read. `focused` is what took the keyboard.
function fakePage(state: object = {}, frameClasses: string[] = []) {
  const classes = new Set(frameClasses);
  const refitted: number[] = [];
  const focused: number[] = [];
  const shown = vi.fn();
  const style = { setProperty: vi.fn() };
  const pane = (index: number) => ({
    index, folded: false, fit: { fit: () => refitted.push(index) }, terminal: { focus: () => focused.push(index) },
    element: { style, classList: fakeClassList(), querySelector: () => null },
  });
  const views = { terminals: { hidden: false }, board: { hidden: false } };
  const page = {
    slot: MANAGER_SLOT + 1, mode: 'terminals', focused: MAIN_INDEX, side: 'main', isMainCollapsed: false, lastWorker: 0,
    chat: { shown, focus: () => focused.push(MAIN_INDEX) }, element: { hidden: false }, layout: evenLayout(),
    panes: [pane(1), pane(2)], views, sides: { frame: { classList: fakeClassList(classes), style }, main: { hidden: false } }, ...state,
  } as unknown as Page;
  return { page, classes, views, refitted, focused, shown };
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

  it('marks the worker the page names, and the mark follows the keyboard to another', () => {
    const { page, classes } = fakePage({ focused: 1, side: 'view' });
    const marked = () => page.panes.filter((pane) => pane.element.classList.contains('current-worker')).map((pane) => pane.index);
    toggleZoom(page);
    expect(marked()).toEqual([1]);
    enterPane(page, 2);
    expect(marked()).toEqual([2]);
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

describe('a collapsed main', () => {
  const inWorker = { focused: 1, side: 'view', lastWorker: 1, isMainCollapsed: true };

  it('is out of sight, gives the view the keyboard, and ends a zoom', () => {
    const { page, classes } = fakePage({ mode: 'board' }, ['zoom', 'main-zoomed']);
    setMainCollapsed(page, true);
    expect(page.sides?.main.hidden).toBe(true);
    expect(page.side).toBe('view');
    expect([...classes]).toEqual(['main-collapsed']);
  });

  it('comes back when the keyboard goes to it, and starts its agent', () => {
    const { page, shown } = fakePage({ ...inWorker, mode: 'board' });
    enterPane(page, MAIN_INDEX);
    expect(page).toMatchObject({ mode: 'board', side: 'main', isMainCollapsed: false });
    expect(page.sides?.main.hidden).toBe(false);
    expect(shown).toHaveBeenCalledOnce();
  });

  it('starts no agent when it comes back on a page behind the one in front', () => {
    const { page, shown } = fakePage({ ...inWorker, element: { hidden: true } });
    enterPane(page, MAIN_INDEX);
    expect(page.isMainCollapsed).toBe(false);
    expect(shown).not.toHaveBeenCalled();
  });

  it('comes back when the last worker closes', () => {
    const { page } = fakePage({ ...inWorker, panes: [] });
    takeSide(page, 'view');
    expect(page).toMatchObject({ focused: MAIN_INDEX, side: 'main', isMainCollapsed: false });
  });

  it.each([
    ['takes the top worker when the one last in did not come back', { focused: 7 }, { focused: 1, isMainCollapsed: true }],
    ['comes back when no worker did', { focused: 7, panes: [] }, { focused: MAIN_INDEX, side: 'main', isMainCollapsed: false }],
    ['leaves the keyboard in a worker that is there', { focused: 2 }, { focused: 2, isMainCollapsed: true }],
    ['is left alone on another view', { focused: 7, panes: [], mode: 'board' }, { focused: 7, isMainCollapsed: true }],
  ])('%s, arriving at the terminals', (_name, state, landed) => {
    const { page } = fakePage({ ...inWorker, ...state });
    landCollapsedOnWorker(page);
    expect(page).toMatchObject(landed);
  });

  it('stays while a fold leaves another worker open, and comes back when the last one folds', () => {
    const { page, focused } = fakePage(inWorker);
    toggleFold(page, 1);
    expect(focused).toEqual([2]);
    expect(page.isMainCollapsed).toBe(true);
    enterPane(page, 2);
    toggleFold(page, 2);
    expect(focused).toEqual([2, MAIN_INDEX]);
    expect(page.isMainCollapsed).toBe(false);
  });
});
