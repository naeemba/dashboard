import { describe, expect, it } from 'vitest';
import { parseSession } from './session';
import { evenLayout } from '../../shared/panes/pane-arrangement';
import { NO_FILE_TABS } from '../../shared/drawer/file-tabs';

const page = { path: '/Users/sharp/work/api', mode: 'board', focused: 3 };
const files = { tabs: [{ path: '/Users/sharp/work/api/README.md', scroll: 120 }], active: 0, closed: [] };

describe('parseSession', () => {
  it('keeps a saved layout as it was written', () => {
    expect(parseSession({ pages: [{ ...page, files }], activeIndex: 0 }))
      .toEqual({
        pages: [{ path: '/Users/sharp/work/api', mode: 'board', focused: 3, side: 'view', isMainCollapsed: false, names: [], layout: evenLayout(), files, claude: [] }],
        activeIndex: 0,
        manager: [],
      });
  });

  it('keeps the terminals layout, and drops a broken one to the even layout', () => {
    const layout = { split: 0.3, order: [2, 1], weights: [null, 1.5, 0.5] };
    expect(parseSession({ pages: [{ ...page, layout }] }).pages[0].layout).toEqual(layout);
    expect(parseSession({ pages: [{ ...page, layout: 'wide' }] }).pages[0].layout).toEqual(evenLayout());
  });

  it('reads nothing out of a file that is not a session', () => {
    expect(parseSession(null)).toEqual({ pages: [], activeIndex: 0, manager: [] });
    expect(parseSession('[]')).toEqual({ pages: [], activeIndex: 0, manager: [] });
    expect(parseSession({})).toEqual({ pages: [], activeIndex: 0, manager: [] });
  });

  // A page with no project cannot be opened, so it goes. The rest of the layout still comes back.
  it('drops a page with no usable path and keeps the others', () => {
    const stored = { pages: [{ mode: 'nvim' }, page, { path: '' }], activeIndex: 1 };
    expect(parseSession(stored).pages)
      .toEqual([{ path: page.path, mode: 'board', focused: 3, side: 'view', isMainCollapsed: false, names: [], layout: evenLayout(), files: NO_FILE_TABS, claude: [] }]);
  });

  // Restoring a view that does not exist would leave the page showing nothing at all.
  it('falls back to terminals for a mode it does not know', () => {
    expect(parseSession({ pages: [{ ...page, mode: 'graphs' }] }).pages[0].mode).toBe('terminals');
    expect(parseSession({ pages: [{ ...page, mode: 7 }] }).pages[0].mode).toBe('terminals');
  });

  // focused indexes the pane array directly, so a number off the end would focus undefined.
  // Workers have no fixed count, so a high number is a pane that may well be open again; whether it is
  // is the restore's to answer.
  it('keeps any pane number and falls back to main for anything that is not one', () => {
    expect(parseSession({ pages: [{ ...page, focused: 5 }] }).pages[0].focused).toBe(5);
    expect(parseSession({ pages: [{ ...page, focused: -1 }] }).pages[0].focused).toBe(0);
    expect(parseSession({ pages: [{ ...page, focused: 1.5 }] }).pages[0].focused).toBe(0);
  });

  it('gives the keyboard back to main where it was left there, and to the view for a side it does not know', () => {
    expect(parseSession({ pages: [{ ...page, side: 'main' }] }).pages[0].side).toBe('main');
    expect(parseSession({ pages: [{ ...page, side: 'left' }] }).pages[0].side).toBe('view');
  });

  it('keeps main collapsed, and shows it for a file from before it could be', () => {
    expect(parseSession({ pages: [{ ...page, isMainCollapsed: true }] }).pages[0].isMainCollapsed).toBe(true);
    expect(parseSession({ pages: [page] }).pages[0].isMainCollapsed).toBe(false);
  });

  it('opens on the first page when the saved one is not there', () => {
    expect(parseSession({ pages: [page], activeIndex: 4 }).activeIndex).toBe(0);
    expect(parseSession({ pages: [page], activeIndex: -1 }).activeIndex).toBe(0);
    expect(parseSession({ pages: [], activeIndex: 0 }).activeIndex).toBe(0);
  });

  // A name is per pane, so it comes back as one slot per pane rather than a list of the panes that
  // happen to have one — otherwise a name lands on the wrong pane the moment a middle one is unnamed.
  it('puts the names back on the panes they were typed into', () => {
    const stored = { pages: [{ ...page, names: ['dev server', null, 'claude', null, null] }] };
    expect(parseSession(stored).pages[0].names).toEqual(['dev server', null, 'claude', null, null]);
  });

  // A file written before names existed is the common case, not an error, and every pane simply has
  // no name. A names field that is not a list is the same answer.
  it('gives every pane no name when the file does not say', () => {
    expect(parseSession({ pages: [page] }).pages[0].names).toEqual([]);
    expect(parseSession({ pages: [{ ...page, names: 'dev server' }] }).pages[0].names).toEqual([]);
  });

  // Whether a name is worth showing is paneName's to answer, so this only keeps the ones that are
  // text at all. A number or an object in the slot would end up drawn on the pane as it is.
  it('drops a name that is not text', () => {
    expect(parseSession({ pages: [{ ...page, names: [7, {}, 'claude', null, false] }] }).pages[0].names)
      .toEqual([null, null, 'claude', null, null]);
  });

  // A slot's id is typed into a shell on launch, so a slot that is not whole is no slot.
  it('keeps each pane\'s Claude session and drops a slot that is not one', () => {
    const resume = { session: 'ccaaf965-c864-48db-8044-30bf27d93087', directory: '/Users/sharp/work/api' };
    const stored = { pages: [{ ...page, claude: [resume, null, { session: 'x; rm -rf ~', directory: '/' }, 7] }] };
    expect(parseSession(stored).pages[0].claude).toEqual([resume, null, null, null]);
  });

  // The manager has no page in the layout, so its workers are kept beside the pages.
  it('keeps the manager\'s Claude sessions and drops a slot that is not one', () => {
    const resume = { session: 'ccaaf965-c864-48db-8044-30bf27d93087', directory: '/Users/sharp/.dashboard/board' };
    expect(parseSession({ pages: [], manager: [null, resume, 'abc'] }).manager).toEqual([null, resume, null]);
    expect(parseSession({ pages: [], manager: 'abc' }).manager).toEqual([]);
  });

  it('resumes nothing from a file written before sessions were kept', () => {
    expect(parseSession({ pages: [page] }).pages[0].claude).toEqual([]);
    expect(parseSession({ pages: [{ ...page, claude: 'abc' }] }).pages[0].claude).toEqual([]);
  });

  it('keeps the order the pages were written in, since that is the tab strip', () => {
    const stored = { pages: [{ path: '/a' }, { path: '/b' }, { path: '/c' }], activeIndex: 2 };
    expect(parseSession(stored).pages.map((entry) => entry.path)).toEqual(['/a', '/b', '/c']);
    expect(parseSession(stored).activeIndex).toBe(2);
  });
});
