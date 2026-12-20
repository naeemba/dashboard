// A project's Files view: the files open in it as tabs, which one is in front, and where each was
// scrolled to, kept in session.json so a restart comes back on the same place (drawer-decision-10).
// `scroll` is the sheet's scrollTop in pixels. `active` is -1 only with no tab open. `closed` is the
// tabs closed, newest last, for the reopen key.
export type FileTab = { path: string; scroll: number };
export type FileTabs = { tabs: FileTab[]; active: number; closed: FileTab[] };

export const NO_FILE_TABS: FileTabs = { tabs: [], active: -1, closed: [] };

// ponytail: enough to undo a run of closes; older ones are dropped.
const CLOSED_LIMIT = 20;

// The file's tab brought forward, or a new one put beside the tab in front, the way a browser opens one.
export function openTab(state: FileTabs, path: string, scroll = 0): FileTabs {
  const open = state.tabs.findIndex((tab) => tab.path === path);
  if (open !== -1) return { ...state, active: open };
  const at = state.active + 1;
  return { ...state, tabs: [...state.tabs.slice(0, at), { path, scroll }, ...state.tabs.slice(at)], active: at };
}

// The tab in front closed, and the one that took its place brought forward: the next, or the last one
// when it was the last.
export function closeTab(state: FileTabs, index = state.active): FileTabs {
  const closing = state.tabs[index];
  if (closing === undefined) return state;
  const tabs = state.tabs.filter((_tab, each) => each !== index);
  const active = index < state.active || state.active >= tabs.length ? state.active - 1 : state.active;
  return { tabs, active, closed: [...state.closed, closing].slice(-CLOSED_LIMIT) };
}

// The last tab closed, open again where it was scrolled to.
export function reopenTab(state: FileTabs): FileTabs {
  const last = state.closed.at(-1);
  if (last === undefined) return state;
  return openTab({ ...state, closed: state.closed.slice(0, -1) }, last.path, last.scroll);
}

// The next tab, or the previous, round from the last to the first.
export function stepTab(state: FileTabs, by: 1 | -1): FileTabs {
  if (state.tabs.length === 0) return state;
  return { ...state, active: (state.active + by + state.tabs.length) % state.tabs.length };
}

export function scrolledTab(state: FileTabs, index: number, scroll: number): FileTabs {
  if (state.tabs[index] === undefined || state.tabs[index].scroll === scroll) return state;
  return { ...state, tabs: state.tabs.map((tab, each) => (each === index ? { ...tab, scroll } : tab)) };
}

function toTab(stored: unknown): FileTab | null {
  const { path, scroll } = (stored ?? {}) as { path?: unknown; scroll?: unknown };
  if (typeof path !== 'string' || path === '') return null;
  return { path, scroll: typeof scroll === 'number' && Number.isFinite(scroll) && scroll > 0 ? scroll : 0 };
}

function toTabs(stored: unknown): FileTab[] {
  return (Array.isArray(stored) ? stored : []).flatMap((tab) => toTab(tab) ?? []);
}

// session.json's entry read back: a tab that is not whole is dropped, and an `active` that names no tab
// lands on the first, so a file edited by hand or written before the view existed opens on what it can.
export function parseFileTabs(stored: unknown): FileTabs {
  const { tabs, active, closed } = (stored ?? {}) as { tabs?: unknown; active?: unknown; closed?: unknown };
  const open = toTabs(tabs);
  const inRange = typeof active === 'number' && Number.isInteger(active) && active >= 0 && active < open.length;
  return { tabs: open, active: inRange ? active : open.length > 0 ? 0 : -1, closed: toTabs(closed).slice(-CLOSED_LIMIT) };
}
