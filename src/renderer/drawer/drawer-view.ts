import type { DashboardBridge, OpenProjects } from '../../shared/app/bridge';
import { relativeAge } from '../../shared/app/age';
import { baseName } from '../../shared/app/base-name';
import { failureText } from '../../shared/errors/failure';
import { DRAWER_TOOLS, FILE_LIST_EMPTY, NO_SESSIONS, SESSION_PAGE_SIZE, type DrawerToolId, type FileEntry } from '../../shared/drawer/drawer';
import { isProjectPage } from '../../shared/manager/manager';
import { icon, iconOnlyButton, type IconName } from '../app/icons';
import { markedText, promptOverlay } from '../app/overlay';
import { diffComments } from './comment-store';
import type { LineComment } from './line-comments';
import { explorerBranch } from './explorer-branch';
import { changedFile, explorerRows, firstTreeRow, rowChange, rowChangedFile } from './explorer-changes';
import { fileIcon, fillCommentRow, fillHeadRow, markChanged } from './explorer-rows-view';
import type { OpenCode } from './file-doors';
import { commentSender } from './send-comments';
import { addDrawerEdge } from './drawer-edge';
import { followRoster } from '../chat/chat-workers-view';
import { SESSION_DOTS } from '../../shared/drawer/session-state';
import { WORKING_REPORT_MS } from '../../shared/panes/working-panes';
import { panesById, type Page } from '../app/page';
import { MAIN_INDEX, paneFromId, terminalId } from '../../shared/panes/terminals';
import { isModified } from '../keys/shortcuts';
import { matchesBinding } from '../../shared/keys/binding';
import { DRAWER_ACTIONS, drawerToolAction, type ExplorerCommand } from '../../shared/keys/drawer-actions';
import { matchesShiftToo } from '../../shared/keys/lookup';
import { isManagerPath } from '../../shared/manager/manager';
import type { Settings } from '../../shared/settings/settings';
import { toggled } from '../settings/settings-rows';
import {
  drawerFollows, drawerKey, drawerRows, drawerToggle, filterHighlight, landedHighlight, refreshDraws, revealedFolders, rowEntry, rowKey, rowLook, sessionDetail,
  listsSessions, memoryDetail, showsNotice, showsRemove, toggledFolders, toolShown, toolsOn, treeStep, type DrawerRow, type ExplorerShows,
} from './drawer-rows';

// The drawer on the left of a page, a side bar of tools: a rail with one button per tool in
// DRAWER_TOOLS, always shown, and beside it the panel of the one chosen (drawer-decision-13). Sessions
// lists the Claude conversations the app started for the page, Memory the gone ones taken off that
// list, with what each reported; Explorer the project's files and folders as a tree, read a folder at
// a time, or on the manager's page the files under its roots (drawer-ipc.ts). Open, the panel pushes
// the page to its right and the panes are measured again; closed only the rail is left. It is opened
// and closed by its button in the title row, beside the tabs, by its key, or by a tool's key or icon. A project's file opens in its Files
// view (files-view.ts), the manager's in the full-screen viewer over the drawer, which is still
// there after. Every rule with a branch is drawer-rows.ts's; this is the DOM.

type DrawerPorts = {
  // The whole bridge, as the roster store follows it (chat-workers-view.ts) for the sessions' dots.
  bridge: DashboardBridge;
  // The page in front, the manager's included, or null on a project whose folder has gone.
  page(): Page | null;
  // What the settings bind an action to now, so the drawer hears its own key and each tool's.
  binding(name: string): string | null;
  // Explorer's keys turn over what it lists of ignored and dot files, saved the settings screen's way:
  // null once saved, else the refusal.
  settings(): Settings;
  keepSettings(next: Settings): Promise<string | null>;
  // A project's file in a tab of its Files view; the manager's, which has none, over the page.
  // `shown` runs once it is, or never for one VS Code took.
  viewFile(page: Page, path: string, line?: number, shown?: () => void): void;
  // A changed file's diff in the diff panel, on the branch checked out in `root`.
  viewDiff(page: Page, root: string, name: string, comment?: LineComment): void;
  openCode: OpenCode;
  report(message: string): void;
  notice(message: string): void;
  // The page's width changed, opening, closing or resizing the panel: its panes are measured again.
  resized(): void;
  // Main's button, at the top of the rail (main-button.ts).
  mainButton: HTMLElement;
  // The settings screen, which its key opens too.
  openSettings(): void;
  // The keyboard back to the page once the panel goes.
  closed(): void;
  // A resume opened this worker on the page, or a branch's comments went to it or to main: the keyboard goes
  // to it, on the terminals view. `open` is null for one that was open already.
  resumed(page: Page, index: number, open: OpenProjects | null): void;
};

// `toggle` with a tool does what drawerToggle says; with none it opens on the last tool or closes.
type Drawer = {
  button: HTMLButtonElement; element: HTMLElement; toggle(tool?: DrawerToolId): void; render(): void;
  // The comments waiting on a branch sent to its agent, from its diff.
  sendComments(page: Page, root: string, pane?: string): void;
  // One just written, put over its agent's message box.
  putOnAgent(page: Page, comment: LineComment): void;
};

// How the session stands, as a coloured dot with its word as the tooltip and what a screen reader says.
function sessionDot(state: keyof typeof SESSION_DOTS): HTMLElement {
  const { dot, word } = SESSION_DOTS[state];
  const element = document.createElement('span');
  element.className = `session-dot ${dot}`;
  element.title = word;
  element.setAttribute('role', 'img');
  element.setAttribute('aria-label', word);
  return element;
}

// How each tool looks on the rail and in its panel. Its label and key are DRAWER_TOOLS's.
const TOOL_LOOKS: Record<DrawerToolId, { icon: IconName; filter: string; empty: string; unmatched: string; keys: string }> = {
  sessions: {
    icon: 'claude', filter: 'Filter sessions', empty: 'No sessions started here yet', unmatched: 'No session matches',
    keys: '↑↓ choose · Enter resumes · F2 renames · Delete to Memory · Escape clears or closes',
  },
  memory: {
    icon: 'fileArchive', filter: 'Filter memory', empty: 'No session removed into Memory yet', unmatched: 'No memory matches',
    keys: '↑↓ choose · Enter resumes · F2 renames · Escape clears or closes',
  },
  explorer: {
    icon: 'folder', filter: 'Filter files', empty: 'No files here', unmatched: FILE_LIST_EMPTY.unmatched,
    keys: '↑↓ choose · ←→ fold · Enter opens · Delete drops a comment · Escape clears or closes',
  },
};

export function createDrawer(ports: DrawerPorts): Drawer {
  const element = document.createElement('div');
  element.className = 'drawer';
  const box = document.createElement('input');
  box.className = 'search-input drawer-filter';
  // A file or a session renamed in Persian is typed right to left, and the box turns round to match.
  box.dir = 'auto';
  const list = document.createElement('ul');
  list.className = 'drawer-list';
  const keys = document.createElement('p');
  keys.className = 'drawer-keys';
  const panel = document.createElement('div');
  panel.className = 'drawer-panel';
  panel.hidden = true;
  panel.append(box, list, keys);
  // A click on a tool does what its key does (conventions-rule-1).
  const toolButtons = DRAWER_TOOLS.map((tool) => {
    const toolButton = iconOnlyButton('drawer-tool', TOOL_LOOKS[tool.id].icon, tool.label, () => toggle(tool.id));
    toolButton.dataset.tool = tool.id;
    return toolButton;
  });
  const rail = document.createElement('nav');
  rail.className = 'drawer-tools';
  // No tool, so not one of toolButtons: it opens a screen over the page and never lights.
  rail.append(ports.mainButton, ...toolButtons, iconOnlyButton('drawer-tool drawer-settings', 'settings', 'Settings', () => ports.openSettings()));
  element.append(rail, panel);
  const stepWidth = addDrawerEdge(element, panel, () => ports.resized());
  // A click anywhere in the drawer, on a row, a heading or empty space, leaves the keyboard in the box,
  // so the arrows, Enter and Escape still work after Load more or a refused resume. A click in the box
  // itself still places the caret.
  element.addEventListener('mousedown', (event) => {
    if (event.target !== box) event.preventDefault();
  });

  // Only the icon, and on every page, the manager's too, so the title row does not move between tabs.
  const button = iconOnlyButton('project drawer-toggle', 'drawer', 'Sessions & files', () => toggle());
  // A click leaves the keyboard where it was until the drawer takes it.
  button.addEventListener('mousedown', (event) => event.preventDefault());

  // Open or closed is one value for the whole app, not each page's (drawer-decision-4): open, it stays
  // open on every tab until it is closed. Not kept across a restart.
  let isOpen = false;
  // The tool the drawer shows, kept while it is closed, so its key opens it where it was left.
  let tool: DrawerToolId = DRAWER_TOOLS[0].id;
  // The one the person chose, shown again on a page that has it after one whose feature for it is off.
  let chosen: DrawerToolId = tool;
  let shownFor: Page | null = null;
  let files: FileEntry[] = [];
  // The folders open when `files` were read, so one read and found empty is not taken for one still coming.
  let filesRead: ReadonlySet<string> = new Set();
  // The folders opened in each tree, by their path as the rows name it, by the folder the tree is of. Kept
  // while the drawer is closed, so it opens on the tree as it was left there.
  const openFolders = new Map<string, ReadonlySet<string>>();
  const foldersOpen = (root: string): ReadonlySet<string> => openFolders.get(root) ?? new Set<string>();
  let sessions = NO_SESSIONS;
  let count = SESSION_PAGE_SIZE;
  let rows: DrawerRow[] = [];
  // The settings the rows were last built under, so a change made on the settings screen redraws them.
  let drawnShows: ExplorerShows | null = null;
  let items: HTMLElement[] = [];
  let highlighted = 0;
  // Nobody has moved the highlight since Explorer came to this tree: it stays on the tree's first row as
  // the rows over it come in.
  let isUntouched = true;
  // The row highlighted when the filter took its first letter, highlighted again once it is emptied;
  // null while the filter is empty.
  let beforeFilter: number | null = null;
  // Every file of the project for the Explorer's filter, asked afresh each time the filter starts, so a
  // file made since is found; null until it comes, and on the manager's page, which git cannot list; none
  // in a folder that is not a repository.
  let whole: FileEntry[] | null = null;
  // A match revealed in the tree, highlighted once the folders opened for it are read.
  let revealing: string | null = null;
  // Each load is numbered, so an answer that arrives after the drawer moved to another page, or after a
  // newer load of the same list, is dropped. The files and the sessions count apart: a folder opened while
  // Load more is in flight must not lose its rows to the sessions' answer, nor the other way round.
  let fileLoads = 0;
  let sessionLoads = 0;
  let wholeLoads = 0;

  // The folder a page's Explorer lists: the project's checkout or one of its worktrees on a project page,
  // and the manager's own folder on its page.
  const branch = explorerBranch({
    bridge: ports.bridge,
    report: ports.report,
    changed: (relist) => {
      if (tool !== 'explorer') return;
      draw(rowKey(rows[highlighted]), true);
      if (relist) load(true, false, true);
    },
    moved: () => {
      files = [];
      // What is typed in the filter stays, looked for in the new folder: the folder can move as you type.
      const query = box.value;
      clearFilter();
      highlighted = 0;
      isUntouched = true;
      revealing = null;
      if (query !== '') {
        box.value = query;
        beforeFilter = 0;
        search();
      }
      draw();
      load(true, false);
    },
  });
  const rootOf = (page: Page): string => (isProjectPage(page) ? branch.root() || page.project.path : page.project.path);
  const focusedPane = (page: Page): string => terminalId(page.slot, page.focused);
  // Explorer on the page, or not showing: only then is git asked what the branch changed.
  function followBranch(): void {
    if (shownFor !== null && tool === 'explorer' && isProjectPage(shownFor)) branch.open(shownFor.project.path, focusedPane(shownFor));
    else branch.close();
  }
  const { send: sendComments, putOnAgent } = commentSender({
    bridge: ports.bridge, report: ports.report, notice: ports.notice,
    boxOf: (page, pane) => (paneFromId(pane).index === MAIN_INDEX ? page.chat : panesById.get(pane)?.screen)?.box,
    landed: (page, index) => ports.resumed(page, index, null),
  });

  function heading(text: string, empty: boolean, emptyText: string): HTMLElement[] {
    const title = document.createElement('li');
    title.className = 'drawer-heading';
    title.textContent = text;
    if (!empty) return [title];
    const none = document.createElement('li');
    none.className = 'drawer-empty';
    none.textContent = emptyText;
    return [title, none];
  }

  function rowElement(row: DrawerRow, index: number, projectPath: string): HTMLElement {
    const item = document.createElement('li');
    item.className = 'drawer-row';
    item.classList.toggle('highlighted', index === highlighted);
    if ('depth' in row) item.style.setProperty('--depth', String(row.depth));
    const name = document.createElement('span');
    name.className = 'drawer-name';
    const detail = document.createElement('span');
    detail.className = 'drawer-detail';
    const look = rowLook(row, isManagerPath(projectPath));
    item.classList.toggle('ignored', look.ignored);
    item.classList.toggle('dotted', look.dotted);
    if (row.kind === 'folder') {
      name.textContent = row.name;
      item.append(icon(row.open ? 'collapse' : 'expand'), icon(row.open ? 'folderOpen' : 'folder'), name);
    } else if (row.kind === 'file') {
      const fileName = baseName(row.file.name);
      name.textContent = fileName;
      item.append(fileIcon(fileName), name);
    } else if (row.kind === 'match') {
      const { match } = row;
      name.append(...markedText(match.name, match.nameMarks));
      detail.className = 'search-detail';
      detail.append(...markedText(match.folder, match.folderMarks));
      item.append(fileIcon(match.name), name, detail);
    } else if (row.kind === 'comment') {
      fillCommentRow(item, row, name, detail);
      item.append(removeMark(row, index, 'Delete this comment'));
    } else if (row.kind === 'session' && tool === 'memory') {
      // A Memory entry: its label, what its last report said, the pull request and when it last ran.
      name.textContent = row.session.label;
      const { outcome, pullRequest } = memoryDetail(row.session);
      const said = document.createElement('span');
      said.className = 'drawer-outcome';
      said.textContent = outcome;
      item.title = outcome;
      item.classList.add('memory');
      detail.textContent = [pullRequest, relativeAge(row.session.lastUsedAt)].filter(Boolean).join(' · ');
      item.append(icon('claude'), name, said, detail);
    } else if (row.kind === 'session') {
      name.textContent = row.session.label;
      const age = relativeAge(row.session.lastUsedAt);
      detail.textContent = [sessionDetail(row.session, projectPath), age].filter(Boolean).join(' · ');
      item.append(sessionDot(row.session.state), icon('claude'), name, detail);
      if (showsRemove(tool, row)) item.append(removeMark(row, index));
    } else if (row.kind === 'more') {
      name.textContent = `Load ${SESSION_PAGE_SIZE} more`;
      item.append(icon('expand'), name);
    } else {
      fillHeadRow(item, row, name, detail);
    }
    const change = tool === 'explorer' ? rowChange(row, branch.view().changes) : null;
    if (change !== null) markChanged(item, change);
    // A click moves the highlight there, then does what Enter does there (conventions-rule-1).
    item.addEventListener('click', () => {
      highlight(index);
      act(row);
    });
    return item;
  }

  // The × a gone session's row, or a comment's, ends with, the mouse's Delete: it takes the highlight
  // there, then does what Delete does, never the row's own Enter.
  function removeMark(row: DrawerRow, index: number, says = 'Remove into Memory'): HTMLElement {
    const mark = icon('reset');
    mark.classList.add('drawer-remove');
    mark.setAttribute('role', 'button');
    mark.setAttribute('aria-label', says);
    mark.title = `${says} (Delete)`;
    mark.addEventListener('click', (event) => {
      event.stopPropagation();
      highlight(index);
      remove(row);
    });
    return mark;
  }

  // `keep` names the row the highlight stays on, wherever the rows moved it. `still` leaves the list
  // scrolled where it is: nobody moved the highlight, an agent's edit came in.
  function draw(keep?: string, still = false): void {
    if (shownFor === null) return;
    const projectPath = shownFor.project.path;
    drawnShows = ports.settings().explorer;
    rows = tool === 'explorer' && isProjectPage(shownFor)
      ? explorerRows(branch.view(), files, foldersOpen(rootOf(shownFor)), box.value, projectPath, whole, drawnShows, filesRead)
      : drawerRows(tool, files, foldersOpen(projectPath), sessions, box.value, projectPath, whole, drawnShows);
    const landed = landedHighlight(rows, revealing ?? keep, highlighted);
    highlighted = isUntouched && !landed.found && box.value === '' ? firstTreeRow(rows) : landed.highlighted;
    if (landed.found) revealing = null;
    items = rows.map((row, index) => rowElement(row, index, projectPath));
    const scrolled = list.scrollTop;
    const look = TOOL_LOOKS[tool];
    const label = DRAWER_TOOLS.find((each) => each.id === tool)?.label ?? tool;
    list.replaceChildren(...heading(label, rows.length === 0, box.value === '' ? look.empty : look.unmatched), ...items);
    if (still) list.scrollTop = scrolled;
    else items[highlighted]?.scrollIntoView({ block: 'nearest' });
  }

  // An arrow key moves the highlight between the rows already drawn and builds nothing.
  function highlight(index: number): void {
    isUntouched = false;
    items[highlighted]?.classList.remove('highlighted');
    highlighted = index;
    items[highlighted]?.classList.add('highlighted');
    items[highlighted]?.scrollIntoView({ block: 'nearest' });
  }

  // What the drawer lists, read again: on opening it both, on Load more and a rename the sessions, on
  // opening a folder the files, which are read a folder at a time.
  function load(withFiles: boolean, withSessions = true, still = false): void {
    const page = shownFor;
    if (page === null) return;
    const failed = (error: unknown): void => ports.report(`Could not read the drawer: ${failureText(error)}`);
    if (withFiles) {
      const ticket = ++fileLoads;
      const root = rootOf(page);
      const asked = foldersOpen(root);
      ports.bridge.listFiles(root, [...asked]).then((next) => {
        if (ticket !== fileLoads) return;
        files = next;
        filesRead = asked;
        draw(isUntouched ? undefined : rowKey(rows[highlighted]), still);
        // Not in the tree once its folders are read: gone since the search listed it.
        revealing = null;
      }, failed);
    }
    if (withSessions) {
      const ticket = ++sessionLoads;
      ports.bridge.listSessions(page.project.path, count, tool === 'memory').then((next) => {
        if (ticket !== sessionLoads) return;
        sessions = next;
        draw();
      }, failed);
    }
  }

  // The sessions read again as a pane's state changes, so each dot follows its session, drawn as
  // refreshDraws says with the highlight on the same session. A failed read leaves the dots as they
  // were: the next change reads them again.
  function refreshSessions(): void {
    const page = shownFor;
    if (page === null || !listsSessions(tool)) return;
    const ticket = sessionLoads;
    ports.bridge.listSessions(page.project.path, count, tool === 'memory').then((next) => {
      if (!refreshDraws(listsSessions(tool), ticket !== sessionLoads, next, sessions)) return;
      sessions = next;
      draw(rowKey(rows[highlighted]));
    }, () => undefined);
  }
  followRoster(ports.bridge, refreshSessions);
  // An interrupted turn sends no hook and no roster change, only a screen gone quiet, which main
  // reads without telling the renderer: without this its dot stays yellow while the list is open.
  setInterval(refreshSessions, WORKING_REPORT_MS);

  // The project's every file for the filter, on a project page's Explorer; the manager's page filters
  // the folders read so far.
  function search(): void {
    const page = shownFor;
    if (page === null || tool !== 'explorer' || !isProjectPage(page)) return;
    const ticket = ++wholeLoads;
    ports.bridge.listProjectFiles(rootOf(page)).then((next) => {
      if (ticket !== wholeLoads) return;
      // The match highlighted stays so, or Enter just after the list lands opens another file.
      const kept = rowEntry(rows[highlighted])?.name;
      whole = next;
      draw(kept);
    }, (error: unknown) => ports.report(`Could not list the project's files: ${failureText(error)}`));
  }

  // The filter emptied, the search it started dropped.
  function clearFilter(): void {
    box.value = '';
    beforeFilter = null;
    whole = null;
    wholeLoads += 1;
  }

  function emptied(): void {
    highlighted = filterHighlight('', highlighted, beforeFilter).highlighted;
    clearFilter();
    draw();
  }

  // The panel in or out of sight, the rail left either way; the panes are measured again only when
  // that changes.
  function setShown(shown: boolean): void {
    if (panel.hidden !== shown) return;
    panel.hidden = !shown;
    dress();
    ports.resized();
  }

  // The page the drawer lists now, read afresh: on opening it, and when another page comes in front of
  // it open. Only opening takes the keyboard; after a tab switch it stays where the switch put it.
  function show(page: Page): void {
    shownFor = page;
    files = [];
    sessions = NO_SESSIONS;
    count = SESSION_PAGE_SIZE;
    highlighted = 0;
    isUntouched = true;
    clearFilter();
    revealing = null;
    setShown(true);
    followBranch();
    draw();
    // The files are read only for Explorer: git and a list of thousands are not worth it for Sessions.
    load(tool === 'explorer');
  }

  function open(page: Page): void {
    isOpen = true;
    button.classList.add('active');
    show(page);
    box.focus();
  }

  // The panel out of sight and listing nothing, still open or not: a closed drawer, or an open one in
  // front of a project whose folder has gone.
  function conceal(): void {
    shownFor = null;
    branch.close();
    fileLoads += 1;
    sessionLoads += 1;
    wholeLoads += 1;
    setShown(false);
    files = [];
    sessions = NO_SESSIONS;
    rows = [];
    items = [];
    list.replaceChildren();
  }

  function hide(): void {
    isOpen = false;
    button.classList.remove('active');
    conceal();
  }

  function close(): void {
    hide();
    ports.closed();
  }

  // The rail and the panel dressed for the tool now chosen; a tool is lit only while its panel shows.
  function dress(): void {
    for (const toolButton of toolButtons) {
      toolButton.classList.toggle('active', toolButton.dataset.tool === tool && !panel.hidden);
    }
    box.placeholder = TOOL_LOOKS[tool].filter;
    keys.textContent = TOOL_LOOKS[tool].keys;
  }

  // The rail's tools for this page, and whether the one it shows changed with them.
  function keepTools(project: string): boolean {
    const tools = toolsOn(project);
    for (const [index, { id }] of DRAWER_TOOLS.entries()) toolButtons[index].hidden = !tools.includes(id);
    const next = toolShown(chosen, project);
    if (next === tool) return false;
    tool = next;
    dress();
    return true;
  }

  function toggle(pressed?: DrawerToolId): void {
    // A drawer concealed on a project whose folder has gone counts as closed, so the key reaches the report.
    const next = drawerToggle(isOpen && shownFor !== null, tool, pressed ?? null);
    if (next === 'close') return close();
    if (pressed !== undefined) tool = chosen = pressed;
    dress();
    if (next === 'switch') {
      clearFilter();
      highlighted = 0;
      isUntouched = true;
      followBranch();
      // Sessions and Memory list from the one `sessions`, so either is read afresh on coming to it.
      if (listsSessions(tool)) {
        sessions = NO_SESSIONS;
        count = SESSION_PAGE_SIZE;
      }
      // Another worker may have the keyboard since, and Explorer stand in its worktree now.
      if (tool === 'explorer') files = [];
      draw();
      if (tool === 'explorer') load(true, false);
      if (listsSessions(tool)) load(false);
      return box.focus();
    }
    const page = ports.page();
    if (page === null) return ports.report('This project\'s folder has gone, so the drawer has nothing to list');
    open(page);
  }

  function act(row: DrawerRow): void {
    const page = shownFor;
    if (page === null) return;
    if (row.kind === 'more') {
      count += SESSION_PAGE_SIZE;
      return load(false);
    }
    isUntouched = false;
    if (row.kind === 'folder') {
      // A submodule's own change; Right still opens the folder.
      if (rowChangedFile(row, branch.view().changes) === undefined) return fold(row.path);
      return openEntry(page, { path: `${rootOf(page)}/${row.path}`, name: row.path });
    }
    if (row.kind === 'file') return openEntry(page, row.file);
    if (row.kind === 'match') return reveal(page, row.match.item);
    if (row.kind === 'comment') {
      ports.viewDiff(page, row.comment.root, row.comment.name, row.comment);
      return box.focus();
    }
    if (row.kind === 'pull') {
      const { pull } = branch.view();
      return pull === null ? undefined : ports.bridge.openExternal(pull.url);
    }
    if (row.kind !== 'session') return command(row.kind);
    ports.bridge.resumeSession(page.slot, row.session.id).then(
      (reply) => {
        if ('refused' in reply) return ports.report(reply.refused);
        hide();
        ports.resumed(page, reply.index, reply.open);
      },
      (error: unknown) => ports.report(`Could not resume ${row.session.label}: ${failureText(error)}`),
    );
  }

  // A file the branch changed opens on its changes, any other as it is. It is beside the drawer now; the
  // keyboard stays in the filter to go on to the next one.
  function openEntry(page: Page, entry: FileEntry): void {
    if (changedFile(entry.name, branch.view().changes)) ports.viewDiff(page, rootOf(page), entry.name);
    else ports.viewFile(page, entry.path, undefined, () => box.focus());
    box.focus();
  }

  // Explorer's keys for a branch, and the rows over its tree that do the same.
  function command(name: ExplorerCommand, row?: DrawerRow): void {
    const page = shownFor;
    if (page === null || !isProjectPage(page)) return;
    if (name === 'send') return sendComments(page, rootOf(page));
    if (name === 'only') {
      branch.toggleOnly();
      return draw(rowKey(rows[highlighted]));
    }
    if (name === 'place') {
      return void branch.pick().then(() => box.focus(), (error: unknown) => ports.report(`Could not list the worktrees: ${failureText(error)}`));
    }
    const file = row?.kind === 'comment' ? row.comment.name : rowEntry(row)?.name ?? null;
    const line = row?.kind === 'comment' && row.comment.side === 'after' ? row.comment.from : null;
    ports.openCode(rootOf(page), file, line);
  }

  function fold(folder: string): void {
    if (shownFor === null) return;
    isUntouched = false;
    if (branch.isOnly()) {
      branch.fold(folder);
      return draw(folder);
    }
    const root = rootOf(shownFor);
    const open = toggledFolders(foldersOpen(root), folder);
    openFolders.set(root, open);
    draw(folder);
    if (open.has(folder)) load(true, false);
  }

  // A match chosen: the filter emptied, the tree with every folder its path runs through open and its
  // row highlighted, and a file opened as Enter on its row would, the keyboard left in the filter.
  function reveal(page: Page, entry: FileEntry): void {
    if (branch.isOnly()) branch.unfold(entry.name);
    else openFolders.set(rootOf(page), revealedFolders(foldersOpen(rootOf(page)), entry.name));
    clearFilter();
    revealing = entry.name;
    draw();
    load(true, false);
    openEntry(page, entry);
  }

  // Left and Right in the tree: a folder opened or closed, or the highlight stepped in or out.
  function step(key: 'left' | 'right'): void {
    const { toggle: folder, highlight: next } = treeStep(rows, highlighted, key);
    if (folder === null) return highlight(next);
    highlighted = next;
    fold(folder);
  }

  function showToggled(setting: keyof ExplorerShows): void {
    const next = toggled(ports.settings(), setting);
    ports.keepSettings(next).then(
      (refused) => (refused === null ? ports.notice(showsNotice(setting, next.explorer)) : ports.report(refused)),
      (error: unknown) => ports.report(`Could not save the setting: ${failureText(error)}`),
    );
  }

  function rename(row: DrawerRow): void {
    const page = shownFor;
    if (page === null || row.kind !== 'session') return;
    void (async () => {
      const label = await promptOverlay('Rename this session', row.session.label, row.session.label, 'Enter renames, Escape keeps the name');
      if (shownFor === page) box.focus();
      if (label === null) return;
      try {
        const reply = await ports.bridge.renameSession(row.session.id, label);
        if (reply !== null) ports.report(reply.refused);
        load(false);
      } catch (error: unknown) {
        ports.report(`Could not rename ${row.session.label}: ${failureText(error)}`);
      }
    })();
  }

  // A Sessions row taken into Memory, the list read again; a running one's refusal says where it runs.
  // A comment is deleted, sent or not.
  function remove(row: DrawerRow): void {
    if (row.kind === 'comment') return diffComments.remove(row.comment.id);
    if (shownFor === null || row.kind !== 'session') return;
    ports.bridge.removeSession(row.session.id).then(
      (reply) => {
        if (reply !== null) return ports.report(reply.refused);
        ports.notice(`${row.session.label} is in Memory now`);
        load(false);
      },
      (error: unknown) => ports.report(`Could not remove ${row.session.label}: ${failureText(error)}`),
    );
  }

  // The filter's first letter keeps the row the tree had and starts the search; emptied, by Backspace
  // or Escape, the tree comes back at that row.
  // Text typed ends a reveal still on its way, or the highlight would land on it among the matches.
  box.addEventListener('input', () => {
    revealing = null;
    if (box.value === '') return emptied();
    const next = filterHighlight(box.value, highlighted, beforeFilter);
    ({ highlighted, beforeFilter } = next);
    if (next.starts) search();
    draw();
  });
  element.addEventListener('keydown', (event) => {
    const row = rows[highlighted];
    const pressed = (shownFor === null ? [] : toolsOn(shownFor.project.path)).find((each) => matchesBinding(event, ports.binding(drawerToolAction(each))));
    const isToggle = matchesBinding(event, ports.binding('project-drawer'));
    const shown = tool === 'explorer'
      ? DRAWER_ACTIONS.find((entry) => entry.scope === 'explorer' && matchesBinding(event, ports.binding(entry.name)))?.action : undefined;
    const setting = shown?.kind === 'explorer-show' ? shown.setting : undefined;
    const asked = shown?.kind === 'explorer' ? shown.command : undefined;
    const resize = DRAWER_ACTIONS.find((entry) => entry.scope === 'drawer'
      && (matchesBinding(event, ports.binding(entry.name)) || matchesShiftToo(entry, event, ports.binding(entry.name))))?.action;
    const widthStep = resize?.kind === 'drawer-resize' ? resize.step : undefined;
    const action = drawerKey(event.key, row, {
      modified: isModified(event), isToggle, isTool: pressed !== undefined, filtering: box.value !== '', isShow: shown !== undefined,
      isResize: widthStep !== undefined, removes: tool === 'sessions',
    });
    if (action === 'ignore') return;
    event.preventDefault();
    switch (action) {
      case 'swallow': return;
      case 'close': return close();
      case 'clear': return emptied();
      case 'tool': return toggle(pressed);
      case 'show':
        if (asked !== undefined) return command(asked, row);
        if (setting !== undefined) showToggled(setting);
        return draw(rowKey(row));
      case 'resize':
        if (widthStep !== undefined) stepWidth(widthStep);
        return;
      case 'next':
      case 'previous':
        if (rows.length === 0) return;
        return highlight((highlighted + (action === 'next' ? 1 : -1) + rows.length) % rows.length);
      case 'act': return act(row);
      case 'rename': return rename(row);
      case 'remove': return remove(row);
      case 'left':
      case 'right': return step(action);
    }
  });

  return {
    button,
    element,
    toggle,
    sendComments, putOnAgent,
    // Asked on every redraw of the title row: once another page is in front, the open drawer lists it.
    render() {
      const front = ports.page();
      const moved = front !== null && keepTools(front.project.path);
      const follow = drawerFollows(isOpen, shownFor, front);
      if (follow === 'show' && front !== null) show(front);
      else if (follow === 'conceal') conceal();
      else if (moved && isOpen && front !== null) show(front);
      else if (isOpen && ports.settings().explorer !== drawnShows) draw(isUntouched ? undefined : rowKey(rows[highlighted]));
      // Another worker focused beside it: Explorer goes to that one's worktree.
      if (isOpen && shownFor !== null) branch.focused(focusedPane(shownFor));
    },
  };
}
