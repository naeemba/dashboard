import type { DashboardBridge } from '../../shared/app/bridge';
import type { BranchChanges, BranchPullRequest, ExplorerPlace } from '../../shared/drawer/changes';
import { failureText } from '../../shared/errors/failure';
import { ranked } from '../../shared/app/fuzzy';
import { paneFromId, paneLabel } from '../../shared/panes/terminals';
import { searchOverlay } from '../app/overlay';
import { diffComments } from './comment-store';
import { isRelisted, placeAfterFocus, placeAtOpen, pullAskedFor, type BranchView, type PlacePick } from './explorer-changes';

// How often Explorer, open on a branch, asks git again what it changed, and every how many of those it
// asks for the folders and the pull request, which a forge answers.
const CHANGES_MS = 10_000;
const FORGE_EVERY = 6;

type BranchPorts = {
  bridge: DashboardBridge;
  report(message: string): void;
  // Something the rows show changed; `relist` when files came or went, so the folders are read again.
  changed(relist?: boolean): void;
  // Explorer stands in another folder: its files are read again.
  moved(): void;
  // Git has answered what the branch changed, the same as before or not.
  read?(): void;
};

// The folder Explorer stands in on a project's page and what is known of the branch there, read from main
// while Explorer shows. Which folder, and what is made of the answers, is explorer-changes.ts's.
export function explorerBranch(ports: BranchPorts) {
  let project: { path: string; focused: string } | null = null;
  // Each project's folders as last read, so Explorer opens on the right one at once.
  const placesOf = new Map<string, ExplorerPlace[]>();
  const picks = new Map<string, PlacePick>();
  // The folder last shown on each, come back to from another project's tab or another tool.
  const shownOn = new Map<string, string>();
  const foldedIn = new Map<string, ReadonlySet<string>>();
  let root = '';
  let changes: BranchChanges | null = null;
  let pull: BranchPullRequest | null = null;
  let only = false;
  let code = false;
  // Each folder stood in is numbered, so an answer about the one before it is dropped.
  let stand = 0;
  let isReading = false;

  const places = (): ExplorerPlace[] => placesOf.get(project?.path ?? '') ?? [];

  // A pick lasts while the pane it was made from is focused; the folder it left in sight is shownOn's.
  function dropPick(path: string, focused: string): void {
    if (picks.get(path)?.focused !== focused) picks.delete(path);
  }

  function settle(next: string): void {
    root = next;
    if (project !== null) shownOn.set(project.path, next);
    stand += 1;
    changes = null;
    pull = null;
    isReading = false;
    readChanges(true);
  }
  function standIn(next: string): void {
    if (next === root) return;
    settle(next);
    ports.moved();
  }

  function readChanges(says: boolean): void {
    if (project === null || isReading) return;
    isReading = true;
    const asked = stand;
    ports.bridge.readChanges(root).then((next) => {
      if (asked !== stand) return;
      isReading = false;
      const isOtherBranch = next?.branch !== changes?.branch;
      if (JSON.stringify(next) !== JSON.stringify(changes)) {
        const relist = isRelisted(changes, next);
        changes = next;
        // Another branch's pull request is not this one's, however long the forge takes to say.
        if (isOtherBranch) pull = null;
        ports.changed(relist);
      }
      if (isOtherBranch) readPull();
      ports.read?.();
    }, (error: unknown) => {
      if (asked !== stand) return;
      isReading = false;
      if (says) ports.report(`Could not read what the branch changed: ${failureText(error)}`);
    });
  }

  // The branch's pull request; the base's own checkout has none to ask about. A forge that cannot answer
  // leaves the row as it was: the tree says all it can without it.
  function readPull(): void {
    const branch = pullAskedFor(changes);
    if (branch === null) return setPull(null);
    const asked = stand;
    ports.bridge.branchPull(root, branch).then((next) => { if (asked === stand && branch === changes?.branch) setPull(next); }, () => undefined);
  }
  function setPull(next: BranchPullRequest | null): void {
    if (JSON.stringify(next) === JSON.stringify(pull)) return;
    pull = next;
    ports.changed();
  }

  // `says` for a read someone asked for: the timer's would say the same failure every minute.
  function readPlaces(says: boolean, then: (places: ExplorerPlace[]) => void): void {
    if (project === null) return;
    const { path } = project;
    ports.bridge.explorerPlaces(path).then((next) => {
      placesOf.set(path, next);
      if (project?.path === path) then(next);
    }, (error: unknown) => { if (says) ports.report(`Could not list the project's worktrees: ${failureText(error)}`); });
  }

  // The folder chosen by hand, kept until another pane is focused.
  function choose(chosen: string): void {
    if (project === null) return;
    picks.set(project.path, { root: chosen, focused: project.focused });
    standIn(chosen);
  }

  // Asked again now, an answer still on its way dropped as too old.
  function again(): void {
    stand += 1;
    isReading = false;
    readChanges(true);
  }

  // The folder a pane stands in, the checkout too, or undefined for one in none of the project's.
  const folderOf = (pane: string, known = places()): string | undefined => known.find((place) => place.panes.includes(pane))?.path;

  let ticks = 0;
  setInterval(() => {
    if (project === null || document.hidden) return;
    ticks += 1;
    readChanges(false);
    if (ticks % FORGE_EVERY !== 0) return;
    readPull();
    readPlaces(false, (next) => { if (project !== null && !next.some((place) => place.path === root)) standIn(project.path); });
  }, CHANGES_MS);
  diffComments.onChange(() => { if (project !== null) ports.changed(); });

  return {
    // Explorer opened on a project's page, or came to it, with this pane focused: the drawer reads the
    // files of `root()` itself then.
    open(path: string, focused: string): void {
      project = { path, focused };
      dropPick(path, focused);
      const at = (known: ExplorerPlace[]): string => placeAtOpen(known, focused, picks.get(path), shownOn.get(path) ?? path, path);
      settle(at(places()));
      readPlaces(true, (next) => standIn(at(next)));
      ports.bridge.hasCode().then((has) => {
        if (has === code) return;
        code = has;
        ports.changed();
      }, () => undefined);
    },
    // Not showing, or on the manager's page, which has no branch.
    close(): void {
      project = null;
      root = '';
      changes = null;
      pull = null;
      stand += 1;
      isReading = false;
    },
    // Another pane focused with Explorer open.
    focused(focused: string): void {
      if (project === null || project.focused === focused) return;
      project = { ...project, focused };
      const { path } = project;
      dropPick(path, focused);
      readPlaces(true, (next) => { if (project?.focused === focused) standIn(placeAfterFocus(next, focused, root, path)); });
    },
    choose,
    again,
    folderOf,
    // In the folder that pane stands in, where focusing one in the checkout would leave it.
    goTo(pane: string): void {
      readPlaces(true, (next) => {
        const folder = folderOf(pane, next);
        if (folder !== undefined) choose(folder);
      });
    },
    root: (): string => root,
    view: (): BranchView => ({
      root, changes, pull, comments: diffComments.all(), only, folded: foldedIn.get(root) ?? new Set(), code: code && project !== null,
    }),
    isOnly: (): boolean => only && changes !== null,
    toggleOnly(): void { only = !only; },
    // A folder of the changed-only tree closed, or opened again.
    fold(folder: string): void {
      const folded = foldedIn.get(root) ?? new Set<string>();
      foldedIn.set(root, folded.has(folder) ? new Set([...folded].filter((each) => each !== folder)) : new Set([...folded, folder]));
    },
    // A match revealed there: no folder on its way is closed.
    unfold(name: string): void {
      foldedIn.set(root, new Set([...(foldedIn.get(root) ?? [])].filter((folder) => !name.startsWith(`${folder}/`))));
    },
    // The list of folders, the one shown highlighted, and Explorer in the one chosen. The folders last read
    // are there at once, and read again: a worktree made since is there to choose.
    async pick(): Promise<void> {
      if (project === null) return;
      const { path } = project;
      const listed = () => places().map((place) => ({
        name: place.checkout ? 'Project checkout' : place.branch,
        detail: [place.checkout ? place.branch : '', ...place.panes.map((id) => paneLabel(paneFromId(id).index))].filter(Boolean).join(' · '),
        choice: place.path,
      }));
      const chosen = await searchOverlay({
        name: 'explorer-place', placeholder: 'Show the checkout or a worktree', empty: 'No worktree matches',
        rows: (query) => ranked(listed(), (row) => `${row.name} ${row.detail}`, query), glyph: (row) => (row.choice === path ? 'folder' : 'branch'), opensOn: root,
        watch: (changed) => {
          let isOpen = true;
          readPlaces(true, () => { if (isOpen) changed(); });
          return () => { isOpen = false; };
        },
      });
      if (chosen === undefined || project?.path !== path) return;
      choose(chosen);
    },
  };
}
