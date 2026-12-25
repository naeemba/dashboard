// A project's Files view: the files open in it as tabs, which one is in front, and where each was
// scrolled to, kept in the saved layout so a restart comes back on the same place (drawer-decision-10).
// `scroll` is the sheet's scrollTop in pixels. `active` is -1 only with no tab open. `closed` is the
// tabs closed, newest last, for the reopen key. `diff` is the folder a branch is checked out in, for a tab
// showing the file's changes there rather than the file (drawer-decision-14).
export type FileTab = { path: string; scroll: number; diff?: string };
export type FileTabs = { tabs: FileTab[]; active: number; closed: FileTab[] };

export const NO_FILE_TABS: FileTabs = { tabs: [], active: -1, closed: [] };

// ponytail: enough to undo a run of closes; older ones are dropped.
const CLOSED_LIMIT = 20;

// What tells one tab from another: a file and its changes are two tabs of one path, and so are its changes
// seen from two folders, one inside the other.
export function tabKey({ path, diff }: Pick<FileTab, 'path' | 'diff'>): string {
  return diff === undefined ? path : `diff:${diff}:${path}`;
}

// The file's tab brought forward, or a new one put beside the tab in front, the way a browser opens one.
export function openTab(state: FileTabs, path: string, scroll = 0, diff?: string): FileTabs {
  const opened: FileTab = { path, scroll, ...(diff !== undefined && { diff }) };
  const open = state.tabs.findIndex((tab) => tabKey(tab) === tabKey(opened));
  if (open !== -1) return { ...state, active: open };
  const at = state.active + 1;
  return { ...state, tabs: [...state.tabs.slice(0, at), opened, ...state.tabs.slice(at)], active: at };
}

// The tab in front closed, and the one that took its place brought forward: the next, or the last one
// when it was the last.
export function closeTab(state: FileTabs): FileTabs {
  const closing = state.tabs[state.active];
  if (closing === undefined) return state;
  const tabs = state.tabs.filter((_tab, each) => each !== state.active);
  const active = Math.min(state.active, tabs.length - 1);
  return { tabs, active, closed: [...state.closed, closing].slice(-CLOSED_LIMIT) };
}

// The last tab closed, open again where it was scrolled to.
export function reopenTab(state: FileTabs): FileTabs {
  const last = state.closed.at(-1);
  if (last === undefined) return state;
  return openTab({ ...state, closed: state.closed.slice(0, -1) }, last.path, last.scroll, last.diff);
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
  const { path, scroll, diff } = (stored ?? {}) as { path?: unknown; scroll?: unknown; diff?: unknown };
  if (typeof path !== 'string' || path === '') return null;
  const at = typeof scroll === 'number' && Number.isFinite(scroll) && scroll > 0 ? scroll : 0;
  return { path, scroll: at, ...(typeof diff === 'string' && diff !== '' && { diff }) };
}

function toTabs(stored: unknown): FileTab[] {
  return (Array.isArray(stored) ? stored : []).flatMap((tab) => toTab(tab) ?? []);
}

// The saved layout's entry read back: a tab that is not whole is dropped, and an `active` that names no tab
// lands on the first, so a layout saved wrong or before the view existed opens on what it can.
export function parseFileTabs(stored: unknown): FileTabs {
  const { tabs, active, closed } = (stored ?? {}) as { tabs?: unknown; active?: unknown; closed?: unknown };
  const open = toTabs(tabs);
  const inRange = typeof active === 'number' && Number.isInteger(active) && active >= 0 && active < open.length;
  return { tabs: open, active: inRange ? active : open.length > 0 ? 0 : -1, closed: toTabs(closed).slice(-CLOSED_LIMIT) };
}
