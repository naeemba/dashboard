import { afterEach, describe, expect, it, vi } from 'vitest';
import { MANAGER_SLOT } from '../../shared/manager/manager';
import { EDITOR_INDEX, MAIN_INDEX, terminalId } from '../../shared/panes/terminals';
import type { Page } from './page';
import { createPageLanding } from './page-landing';

// page.ts builds terminals, which need a browser; landing only needs it to switch the notes' page.
vi.mock('./page', () => ({ showNotesPage: vi.fn() }));

const SLOT = MANAGER_SLOT + 1;
const RESTARTED = `restart ${terminalId(SLOT, EDITOR_INDEX)}`;

// `calls` is what main and the view were told, in order.
function setup(state: object = {}, isRestoring = false) {
  const calls: string[] = [];
  const record = (name: string) => () => { calls.push(name); };
  const shown = vi.fn();
  const notice = vi.fn();
  const editor = { exited: false, folded: false, fit: { fit: record('fit') }, terminal: { focus: record('focus view') } };
  const readView = { element: { focus: record('focus view') }, open: record('open') };
  const page = {
    slot: SLOT, mode: 'board', focused: MAIN_INDEX, side: 'main', isMainCollapsed: false, lastWorker: 0, panes: [], views: {}, sides: null,
    element: { hidden: false },
    chat: { shown, focus: record('focus main') }, editor, editorStarted: false, board: readView, notes: readView,
    files: { draw: record('draw'), focus: record('focus view') }, ...state,
  } as unknown as Page;
  const landing = createPageLanding({
    putAway: vi.fn(), isRestoring: () => isRestoring, restart: (paneId) => calls.push(`restart ${paneId}`),
    focusTerminal: vi.fn(), renderStatus: vi.fn(), notice,
  });
  return { page, editor, calls, shown, notice, landing };
}

describe('focusMode', () => {
  it.each([
    ['fits nvim and then starts it', 'nvim', ['fit', RESTARTED]],
    ['reads the board', 'board', ['open']],
    ['reads the notes', 'notes', ['open']],
    ['draws Files', 'files', ['draw']],
  ])('%s on arrival, and leaves the keyboard in main', (_name, mode, prepared) => {
    const { page, calls, landing } = setup({ mode });
    landing.focusMode(page, true);
    expect(calls).toEqual([...prepared, 'focus main']);
  });

  it('starts main on arrival, but not while the launch is restoring the pages', () => {
    const arrived = setup();
    arrived.landing.focusMode(arrived.page, true);
    expect(arrived.shown).toHaveBeenCalledOnce();

    const restoring = setup({}, true);
    restoring.landing.focusMode(restoring.page, true);
    expect(restoring.shown).not.toHaveBeenCalled();
  });

  it('does not start a collapsed main', () => {
    const { page, shown, landing } = setup({ side: 'view', isMainCollapsed: true });
    landing.focusMode(page, true);
    expect(shown).not.toHaveBeenCalled();
  });
});

describe('focusSide', () => {
  it('moves the keyboard to the board without reading it again', () => {
    const { page, calls, landing } = setup();
    landing.focusSide(page, 'view');
    expect(calls).toEqual(['focus view']);
  });

  it('starts an nvim that was quit again', () => {
    const { page, editor, calls, landing } = setup({ mode: 'nvim', editorStarted: true });
    editor.exited = true;
    landing.focusSide(page, 'view');
    expect(calls).toEqual([RESTARTED, 'focus view']);
  });
});

describe('toggleMain', () => {
  afterEach(() => vi.unstubAllGlobals());
  const body = {};
  const typeIn = (activeElement: object) => vi.stubGlobal('document', { body, activeElement });

  it('collapses main and moves its keyboard to the view, then brings both back', () => {
    const { page, calls, landing } = setup({ editor: null });
    typeIn(body);
    landing.toggleMain(page);
    expect(page).toMatchObject({ mode: 'board', side: 'view', isMainCollapsed: true });
    landing.toggleMain(page);
    expect(page).toMatchObject({ mode: 'board', side: 'main', isMainCollapsed: false });
    expect(calls).toEqual(['focus view', 'focus main']);
  });

  it('leaves the keyboard in the drawer, which then goes back to the view', () => {
    const { page, calls, landing } = setup({ editor: null });
    typeIn({});
    landing.toggleMain(page);
    expect(page).toMatchObject({ side: 'view', isMainCollapsed: true });
    expect(calls).toEqual([]);
  });

  it('keeps main, and says why, on the terminals with no worker open', () => {
    const pane = { index: 1, folded: true, fit: { fit: vi.fn() }, element: { classList: { toggle: vi.fn() } } };
    const { page, notice, landing } = setup({ mode: 'terminals', panes: [pane] });
    landing.toggleMain(page);
    expect(page.isMainCollapsed).toBe(false);
    expect(notice).toHaveBeenCalledOnce();
    page.panes[0]!.folded = false;
    typeIn({});
    landing.toggleMain(page);
    expect(page.isMainCollapsed).toBe(true);
    expect(notice).toHaveBeenLastCalledWith('');
  });

  it('does nothing on the manager', () => {
    const { page, notice, landing } = setup({ slot: MANAGER_SLOT, mode: 'terminals', panes: [{ index: 1, folded: false }] });
    landing.toggleMain(page);
    expect(page.isMainCollapsed).toBe(false);
    expect(notice).not.toHaveBeenCalled();
  });
});
