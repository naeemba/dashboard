import type { BrowserState } from '../../shared/browser/browser';
import { isRecord } from '../../shared/app/is-record';

// Each project's tabs as the next launch reopens them (browser-decision-15): the person's own, in
// order, and which of them was on screen. An agent's tab is left out: its agent is gone or holds new
// ids by then, and a tab nobody asked for is clutter. So is a new tab with nothing loaded.
export type SavedTabs = { urls: string[]; active: number | null };

export const TABS_FILE = 'browser-tabs.json';

export function savedTabs(state: BrowserState): SavedTabs {
  const kept = state.tabs.filter((tab) => tab.holder === 'user' && tab.url !== '' && tab.url !== 'about:blank');
  const active = kept.findIndex((tab) => tab.id === state.active);
  return { urls: kept.map((tab) => tab.url), active: active === -1 ? null : active };
}

// The file as written, each project's entry whole or left out: a hand edit that broke one costs that
// project its tabs and no other. An address no tab may load is not refused here but by browser.open on
// the restore, which skips that tab alone: a `data:` page the person held is saved, and must not cost
// the project its whole list.
export function readSavedTabs(text: string | null): Map<string, SavedTabs> {
  const saved = new Map<string, SavedTabs>();
  let parsed: unknown;
  try {
    parsed = JSON.parse(text ?? 'null');
  } catch {
    return saved;
  }
  if (!isRecord(parsed)) return saved;
  for (const [projectPath, entry] of Object.entries(parsed)) {
    if (!isRecord(entry) || !Array.isArray(entry.urls)) continue;
    const urls = entry.urls.filter((url): url is string => typeof url === 'string');
    if (urls.length !== entry.urls.length || urls.length === 0) continue;
    const { active } = entry;
    saved.set(projectPath, { urls, active: typeof active === 'number' && Number.isInteger(active) && active >= 0 && active < urls.length ? active : null });
  }
  return saved;
}

export type TabMemoryDoors = {
  // The file's text, null when there is none; throws when it is there and cannot be read.
  read(): string | null;
  write(text: string): void;
  // browser.open of a tab for the person, answering its id, null when refused.
  open(projectPath: string, url: string): Promise<number | null>;
  // browser.switch to that tab.
  show(projectPath: string, tab: number): Promise<unknown>;
  current(projectPath: string): BrowserState;
  // This screen is joined to a host: a project shown is the host's, even at one of our folder paths.
  joined(): boolean;
  // Whether the project's browser is on. Off, every reopening is refused, and the empty browser left
  // would be saved over its list.
  isOn(projectPath: string): boolean;
};

// A project's tabs come back the first time its browser is on screen, not at launch: a dozen projects
// would each load every page at once. Until then nothing is written for it, so an agent's tab opened
// first never writes over the list waiting to come back. After that each change is written as it
// happens, a second at most after it, not at quit, so a crash or a kill loses that second at most. The
// second gathers a burst, a single-page site moving its address on each click, into one write.
export const WRITE_DELAY_MS = 1000;

export function tabMemory(doors: TabMemoryDoors) {
  // A file there but unreadable is never written over: every project's list in it would go.
  let saved = new Map<string, SavedTabs>();
  let stopped = false;
  try {
    saved = readSavedTabs(doors.read());
  } catch {
    stopped = true;
  }
  // A project's restore under way, by the run doing it, or done.
  const phase = new Map<string, symbol | 'restored'>();
  let pending: NodeJS.Timeout | null = null;

  function write(): void {
    pending = null;
    try {
      doors.write(JSON.stringify(Object.fromEntries(saved), null, 2));
    } catch {
      // A full disk or a folder gone: the next change writes the whole file again.
    }
  }

  function save(projectPath: string, state: BrowserState): void {
    if (stopped || doors.joined() || phase.get(projectPath) !== 'restored') return;
    const next = savedTabs(state);
    const before = saved.get(projectPath);
    if (JSON.stringify(next) === JSON.stringify(before ?? { urls: [], active: null })) return;
    if (next.urls.length === 0) saved.delete(projectPath);
    else saved.set(projectPath, next);
    pending ??= setTimeout(write, WRITE_DELAY_MS);
  }

  return {
    // Every change to a project's tabs, an action's or the page's own (a link followed).
    saw: save,
    async shown(projectPath: string): Promise<void> {
      if (doors.joined() || !doors.isOn(projectPath) || phase.has(projectPath)) return;
      const run = Symbol(projectPath);
      phase.set(projectPath, run);
      const { urls, active } = saved.get(projectPath) ?? { urls: [], active: null };
      const ids: (number | null)[] = [];
      for (const url of urls) {
        ids.push(await doors.open(projectPath, url));
        // Let go of part way (the project closed), or shown again since: what it had not opened yet
        // stays saved, and only the latest run goes on.
        if (phase.get(projectPath) !== run) return;
      }
      const onScreen = active === null ? null : ids[active] ?? null;
      if (onScreen !== null) await doors.show(projectPath, onScreen);
      phase.set(projectPath, 'restored');
      save(projectPath, doors.current(projectPath));
    },
    // The project's tabs went from this screen without the person closing them (browser.reset): its
    // list stays as it was, and comes back on its next show.
    letGo(projectPath: string): void {
      phase.delete(projectPath);
    },
    // The app is quitting: the tabs its window takes down with it are not the person closing them. A
    // write still waiting goes now.
    stop(): void {
      stopped = true;
      if (pending === null) return;
      clearTimeout(pending);
      write();
    },
  };
}
