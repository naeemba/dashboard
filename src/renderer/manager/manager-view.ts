import type { Action } from '../../shared/keys/actions';
import { isActionOf } from '../keys/action-of';
import { relativeAge } from '../../shared/app/age';
import { icon } from '../app/icons';
import { clampIndex, heldIndex } from '../../shared/app/clamp-index';
import { formatSize } from '../../shared/ship/git-worktrees';
import {
  alertSummary, answerTarget, awayChanged, awayStart, canOpen, groupOpenings, isAwayLine, lineKey, managerLines,
  paneAge, queueLength, queueRefresh, noPaneText, removableWorktree, slotOfLine, stateLabel, withQueue, type ManagerLine, type ManagerRow,
  type ManagerWorktree, type PaneSummary, type WorktreeTarget,
} from '../../shared/manager/manager';
import { countChips, createOverview } from './manager-panels';
import { headingOf, heldFocus, previewFocus, previewOf, type Preview } from './preview';
import { createPreviewPanel } from './preview-view';
import { NEED_LABELS, nextLanding, needsYou, type Need, type NeedLanding } from '../../shared/manager/needs-you';
import { listedJobs } from '../chat/chat-job-view';
import {
  cardCounts, FLEET_GLYPHS, lastEvent, openPullRequests, pullRequestText, workerGroups,
} from './fleet-row';
import { applySnoozes, parseSnoozes, storedSnoozes, withSnoozed } from './snooze';
import { createAway } from './away-view';
import { awayPartText } from '../../shared/manager/away';
import type { ManagerReads } from './manager-reads';
import { holdParts } from './hold-line';
import { isQueueEmpty, queueFold } from './queue-fold';
import { createQueueFoldView } from './queue-fold-view';
import type { QueueStanding } from '../../shared/workers/worker-roster';
import { isBareCharacter } from '../keys/shortcuts';
import { paneTokens, projectTokens } from '../../shared/usage/usage';
import { memoryText, nearCap } from '../../shared/processes/scope-memory';
import { dirtyLabel, worktreePaneText } from '../../shared/ship/worktree-rows';
import type { JumpToWorktree } from '../ship/worktree-view';

export type ManagerOptions = {
  // Where a pane row lands you: the project holding that slot, and the pane at that index.
  onJump(slot: number, index: number): void;
  // One keystroke, straight to that pane's shell, without going there.
  onAnswer(slot: number, index: number, key: string): void;
  // Closes the project holding that slot, or says why it cannot. The view picks the project; what
  // stops it is project.close's in main, and close-project.ts asks what closing costs.
  onClose(slot: number): void;
  // Redraws the page. The rows are the renderer's, so the view asks for them back rather than keeping
  // its own copy; the status bar, which names what the selection is on, is redrawn by the same call.
  onChanged(): void;
  // Enter on a worktree row: lands on its pane, or hands back the sentence saying why it could not —
  // the same answer the worktree dialog gets.
  onJumpWorktree: JumpToWorktree;
  // Enter on a queue item: wherever it points. The same answer as onJumpWorktree — a sentence when it
  // could not land, '' when it did.
  onJumpNeed(need: NeedLanding): string;
  // The removal key on a worktree row, and its button. What is asked, and what is forced, is
  // worktree-removal.ts's.
  onRemoveWorktree(target: WorktreeTarget): void;
  // A sentence for the status bar, or '' to take back the one this view put there. Every one is an
  // answer to a jump, never a failure, so none of them goes in the log.
  onNotice(message: string): void;
  // What a key is bound to now, so the status bar names the removal key in force.
  binding(actionName: string): string;
  // Every open project's board and every worktree git knows of in it, read in the background.
  reads: ManagerReads;
  // The pane queue as main last sent it, for the starts the status line says are held and its
  // expandable row lists.
  queue(): QueueStanding;
};

export type ManagerView = {
  element: HTMLElement;
  // The rows are read from the renderer's pages, which are the live ones — the page holds none of its
  // own, so a bell that arrives while you are looking at it shows up on the next redraw.
  render(rows: readonly ManagerRow[]): void;
  // The in-place redraw, asked for by the timer and by a token sweep: the fields that change while the
  // list itself does not — on a pane row the line it last printed, how long ago that was, its figure;
  // on a project row its figures; and the selected line's preview.
  refreshRows(rows: readonly ManagerRow[]): void;
  statusLabel(): string;
  // The manager's own keys, found by the window's one lookup and handed here. Same arrangement the
  // board has, and for the same reason: one place decides what every key on every screen does.
  runAction(action: Action): void;
  // The key that works from anywhere: does what Enter does on the next item in the queue, oldest
  // first and on past the one it last landed on, and hands back a sentence for the status bar: why
  // it could not land, that nothing is waiting, or ''.
  goToNextNeed(rows: readonly ManagerRow[]): string;
};

function textCell(className: string, text: string): HTMLElement {
  const cell = document.createElement('span');
  cell.className = className;
  cell.textContent = text;
  return cell;
}

// One token figure. A project's and a pane's are both this class, so the stylesheet finds them the
// same way on either row.
function tokenCell(text: string): HTMLElement {
  return textCell('manager-tokens', text);
}

// A project's figure with its window named in front of it: `this week 142.9M`. Named on the row
// rather than once above the list, because a heading over the far right of a wide panel is a heading
// nobody connects to a number sixty characters away. A project nothing was spent on has empty figures,
// and the stylesheet hides the name with them.
function labelledTokens(label: string, text: string): HTMLElement {
  const figure = document.createElement('span');
  figure.className = 'manager-figure';
  const name = document.createElement('span');
  name.className = 'manager-figure-name';
  name.textContent = label;
  figure.append(name, tokenCell(text));
  return figure;
}

// The names of the columns under a project, as a row of their own above its first terminal and above
// its first worktree. It shares the grid of the rows under it, so each name sits over its column.
// Not a line the keyboard can land on: it is not in `lines`, and it takes no click.
const GROUP_COLUMNS = {
  need: ['Needs you', 'Project', 'What', 'Waiting'],
  pane: ['Terminal', 'Last line on screen', 'Status', 'Last output', 'Tokens', 'Memory'],
  worktree: ['Worktree', 'Changes', 'Size', 'Started', 'Terminal', ''],
} as const;

// Kept in the window's own storage, which outlives a restart: a snooze is a choice about this screen,
// which nothing in main reads (manager-decision-4).
const SNOOZES_KEY = 'manager-snoozes';

function groupHead(kind: keyof typeof GROUP_COLUMNS): HTMLElement {
  const item = document.createElement('li');
  item.className = `manager-group manager-group-${kind}`;
  item.setAttribute('role', 'presentation');
  item.append(...GROUP_COLUMNS[kind].map((text) => {
    const cell = document.createElement('span');
    cell.textContent = text;
    return cell;
  }));
  return item;
}

// A pane's figure written into a row that already has its cells. Only a figure that has moved is
// written: the sweep runs over every row every half minute and almost none of them have changed, and
// setting textContent replaces the text node either way.
function writeTokens(row: Element | undefined, text: string): void {
  const cell = row?.querySelector('.manager-tokens');
  if (cell && cell.textContent !== text) cell.textContent = text;
}

function writeMemory(cell: Element | null | undefined, pane: PaneSummary): void {
  if (!cell) return;
  const text = memoryText(pane.memory);
  if (cell.textContent !== text) cell.textContent = text;
  cell.classList.toggle('manager-memory-near', nearCap(pane.memory));
}

export function createManagerView(options: ManagerOptions): ManagerView {
  const element = document.createElement('div');
  element.className = 'view view-manager';
  // Focusable, so arriving here takes the keyboard off whatever pane had it. Without it you would be
  // looking at this page while your typing still went into the shell you came from.
  element.tabIndex = -1;
  const empty = document.createElement('p');
  empty.textContent = 'No project is open, so there is nothing to watch yet.';
  const list = document.createElement('ul');
  list.className = 'manager-list';
  // The status line along the top: the week against the budget, every open project added up, and the
  // worktrees out.
  const overview = createOverview();
  // Under the status line, what waits and runs, folded to its counts until the fold key opens it.
  let queueUnfolded = false;
  function toggleQueue(): void {
    queueUnfolded = !queueUnfolded;
    options.onChanged();
  }
  const fold = createQueueFoldView(toggleQueue);
  const projects = document.createElement('section');
  projects.className = 'manager-panel manager-projects';
  const projectsHeading = document.createElement('h2');
  projectsHeading.textContent = 'Projects';
  projects.append(projectsHeading, list);
  // What is waiting on you, oldest first, above everything else on the page. Its rows are in the same
  // list the arrows walk; only where they are drawn differs.
  const needs = document.createElement('section');
  needs.className = 'manager-panel manager-needs';
  const needsList = document.createElement('ul');
  needsList.className = 'manager-list';
  const needsNone = document.createElement('p');
  needsNone.className = 'manager-needs-none';
  needsNone.textContent = 'Nothing needs you.';
  const snoozedCount = document.createElement('p');
  snoozedCount.className = 'manager-needs-none';
  needs.append(needsList, needsNone, snoozedCount);
  // The lines the arrows walk on the left, the selected one's detail beside them.
  const listColumn = document.createElement('div');
  listColumn.className = 'manager-lists';
  // Under the projects, where the arrows reach it last: what happened while you were away.
  const away = createAway(options.reads);
  listColumn.append(needs, projects, away.element);
  const previewPanel = createPreviewPanel((index) => {
    previewFocused = index;
    answerFromPreview();
  });
  const body = document.createElement('div');
  body.className = 'manager-body';
  body.append(listColumn, previewPanel.element);
  element.append(overview.element, fold.element, empty, body);

  // Asked by both draws, and cheap when nothing is due: manager-reads.ts decides what is old. The
  // timer's draw asking too is what keeps the counts moving while the page is only watched.
  function askReads(rows: readonly ManagerRow[]): void {
    options.reads.refresh(
      rows.map((row) => row.path),
      rows.flatMap((row) => row.worktrees.map((entry) => entry.worktreePath)),
    );
  }

  // Everything on the page that is not the list, from one place: both draws want it. A project's
  // worktrees are among its lines whether it is open or shut, so the lines are where they are counted.
  function drawPanels(rows: readonly ManagerRow[], drawn: readonly ManagerLine[]): void {
    const worktreePaths = drawn.flatMap((line) => (line.kind === 'worktree' ? [line.worktree.worktreePath] : []));
    const budget = options.reads.budget();
    const queue = options.queue();
    overview.draw(rows, options.reads.dirtiness(), worktreePaths, budget, holdParts(budget?.usageLimit ?? null, queue));
    fold.draw(queueFold(queue, listedJobs(), Date.now()), queueUnfolded, options.binding('manager-queue'));
  }

  // Asked again by every draw: a pane's screen moves without its row changing. The keyboard leaves the
  // preview once the question it was answering has gone.
  function drawPreview(rows: readonly ManagerRow[]): void {
    const before = preview;
    preview = previewOf(lines[selected], { rows, boardOf: options.reads.boardOf, pullRequestsOf: options.reads.pullRequestsOf });
    previewFocused = heldFocus(previewFocused, before, preview);
    element.classList.toggle('preview-focused', previewFocused !== null);
    previewPanel.draw(preview, previewFocused, `A digit answers · ${options.binding('manager-select-right')} walks the answers`);
  }

  // Enter, or a click, on one of the preview's answers: the digit beside it, as if typed on the row.
  function answerFromPreview(): void {
    const target = lines[selected] ? answerTarget(lines[selected]) : null;
    if (target && previewFocused !== null) options.onAnswer(target.slot, target.index, String(previewFocused + 1));
  }

  function dirtyText(worktreePath: string): string {
    const { checked, dirty, unreadable } = options.reads.dirtiness();
    return dirtyLabel(worktreePath, checked, dirty, unreadable);
  }

  function writeDirty(cell: Element | null | undefined, worktreePath: string): void {
    if (!cell) return;
    const { dirty, unreadable } = options.reads.dirtiness();
    cell.textContent = dirtyText(worktreePath);
    cell.classList.toggle('is-dirty', dirty.has(worktreePath));
    cell.classList.toggle('unreadable', unreadable.has(worktreePath));
  }

  // A worktree no card was shipped into has no start time and no pane, so both cells are empty.
  function ageText({ entry }: ManagerWorktree): string {
    // A timestamp the clock cannot read says nothing rather than "Invalid Date" — see age.ts.
    return entry ? relativeAge(entry.startedAt) ?? '' : '';
  }

  let lines: ManagerLine[] = [];
  // The element drawn for each line, by the line's index. Not `list.children`: the column names above
  // each group are children too, and counting them would write one row's figures into its neighbour.
  let rowElements: HTMLElement[] = [];
  // Which projects are showing their panes, kept by slot rather than by position: a project dragged
  // along the tab strip is the same project and stays open.
  const opened = new Set<number>();
  let selected = 0;
  // What the selection is on, rather than where it is. A bell arriving inserts a pane row, and an
  // index alone would slide the highlight onto a different pane between you reading it and pressing
  // Enter — so the next redraw finds the same line again wherever it has moved to.
  let selectedKey = '';
  // The queue item the next-thing key last landed on, so the next press goes on to the one after it.
  let lastNeedKey: string | null = null;
  // The selected line's detail, and the answer in it the keyboard is on, or null while on the list.
  let preview: Preview | null = null;
  let previewFocused: number | null = null;
  let snoozes = parseSnoozes(localStorage.getItem(SNOOZES_KEY));
  let stored = storedSnoozes(snoozes);
  function paneLine(line: Extract<ManagerLine, { kind: 'pane' }>): HTMLElement {
    const item = document.createElement('li');
    item.className = 'manager-pane';
    const name = document.createElement('span');
    name.className = 'manager-name';
    name.textContent = line.pane.name;

    // Read only for a row that is being drawn: it comes off the live terminal, and the panes of a
    // project nobody has opened are not on screen to want it.
    const lastPrinted = document.createElement('span');
    lastPrinted.className = 'manager-last-printed';
    lastPrinted.textContent = line.pane.lastPrinted();

    const state = document.createElement('span');
    state.className = `manager-state manager-${line.pane.state}`;
    state.textContent = stateLabel(line.pane);
    // How long it has been since the pane printed anything, which is the half of the row worth
    // reading: the text beside it can be a spinner redrawing the same line, but forty minutes is
    // forty minutes. A pane that has printed nothing yet has no age and is given none.
    const age = document.createElement('span');
    age.className = 'manager-age';
    age.textContent = paneAge(line.pane.lastPrintedAt);

    // What the agent in this pane has cost. Nothing at all for a pane with no agent in it, which is
    // most of them: a column of `0` down the list would say only that five shells are not Claude Code.
    const tokens = tokenCell(paneTokens(line.pane.tokens));
    // What its systemd scopes hold, the cap named beside it once it is near; nothing without a scope.
    const memory = document.createElement('span');
    memory.className = 'manager-memory';
    writeMemory(memory, line.pane);
    item.append(name, lastPrinted, state, age, tokens, memory);
    return item;
  }

  // One item on the queue: what it is about, which project, what it wants and how long it has waited.
  function needLine(line: Extract<ManagerLine, { kind: 'need' }>): HTMLElement {
    const item = document.createElement('li');
    item.className = `manager-need manager-need-${line.need.kind}`;
    const cells: [string, string][] = [
      ['manager-need-subject', line.need.subject],
      ['manager-need-project', line.need.project],
      ['manager-need-what', NEED_LABELS[line.need.kind]],
      ['manager-age', paneAge(line.need.since)],
    ];
    item.append(...cells.map(([className, text]) => {
      const cell = document.createElement('span');
      cell.className = className;
      cell.textContent = text;
      return cell;
    }));
    return item;
  }

  // The queue's own list, with its column names over it when there is anything to name.
  function drawQueue(items: readonly HTMLElement[]): void {
    needsList.replaceChildren(...(items.length > 0 ? [groupHead('need'), ...items] : []));
    needsNone.hidden = items.length > 0;
  }

  function keepSnoozes(next: typeof snoozes): void {
    snoozes = next;
    const text = storedSnoozes(next);
    if (text === stored) return;
    stored = text;
    localStorage.setItem(SNOOZES_KEY, text);
  }

  // Any line's element. Its click finds the line's place when it fires rather than when it was built:
  // the queue redraws on its own, and a row built before an item joined it sits one place further down.
  function lineElement(line: ManagerLine): HTMLElement {
    const item = isAwayLine(line) ? away.lineElement(line)
      : line.kind === 'need' ? needLine(line)
      : line.kind === 'pane' ? paneLine(line)
      : line.kind === 'worktree' ? worktreeLine(line) : projectLine(line);
    // A click moves the selection to the row first and then does what Enter does there.
    item.addEventListener('click', () => {
      previewFocused = null;
      setSelection(rowElements.indexOf(item));
      open();
    });
    return item;
  }

  // The needs not snoozed. Every list of them is read here, so a snooze that woke is forgotten, and
  // the count says what is hidden, whichever draw asked.
  function currentNeeds(rows: readonly ManagerRow[]): Need[] {
    const now = Date.now();
    const machine = { jobs: listedJobs(), now };
    const all = needsYou(rows, options.reads.boardOf, options.reads.dirtiness().dirty, options.reads.pullRequestsOf, machine);
    const applied = applySnoozes(snoozes, all, now);
    keepSnoozes(applied.snoozes);
    const hidden = all.length - applied.shown.length;
    snoozedCount.textContent = `${hidden} snoozed · ${options.binding('manager-wake')} shows them`;
    snoozedCount.hidden = hidden === 0;
    return applied.shown;
  }

  function needLines(rows: readonly ManagerRow[]): ManagerLine[] {
    return currentNeeds(rows).map((need) => ({ kind: 'need', need }));
  }

  function projectLine(line: Extract<ManagerLine, { kind: 'project' }>): HTMLElement {
    const item = document.createElement('li');
    item.className = 'manager-project';
    item.append(...projectCells(line));
    return item;
  }

  // A project's one line, cells only, so the timer's redraw puts a fresh answer into the row it already
  // has: a worker changing state moves its glyph without the list being torn down under someone reading
  // it. fleet-row.ts decides what each cell counts.
  function projectCells(line: Extract<ManagerLine, { kind: 'project' }>): HTMLElement[] {
    // Only a project with panes to show gets an arrow; on a quiet one there is nothing to open and a
    // marker saying otherwise would be inviting a key that does nothing. A span of its own, so that
    // the name beside it holds a folder's name and nothing else: an arrow sharing that span crosses
    // to the far side of a Persian name and stops lining up with the row above.
    const marker = document.createElement('span');
    marker.className = 'manager-marker';
    if (canOpen(line.row)) marker.append(icon(line.open ? 'collapse' : 'expand'));
    const name = textCell('manager-name', line.row.name);
    const board = options.reads.boardOf(line.row.path);
    const pulls = options.reads.pullRequestsOf(line.row.path);
    const workers = textCell('manager-workers', '');
    workers.append(...workerGroups(line.row.panes).map(({ state, count }) => {
      const glyphs = textCell(`manager-worker-${state}`, FLEET_GLYPHS[state].repeat(count));
      glyphs.title = `${count} ${state}`;
      return glyphs;
    }));
    const pullRequests = textCell('manager-pull-requests', '');
    pullRequests.append(...openPullRequests(board, pulls).map((pull) => {
      const cell = textCell('manager-pull-request', pullRequestText(pull));
      if (pull.status) cell.dataset.status = pull.status;
      return cell;
    }));
    const event = lastEvent(line.row.panes, board, pulls);
    return [
      marker, name, workers, countChips(cardCounts(board)), pullRequests,
      labelledTokens('5 hours', projectTokens(line.row.tokens)),
      textCell('manager-last-event', event ? `${event.kind} ${paneAge(event.at)}` : ''),
    ];
  }

  // A worktree of this project: one the app made for a card, or one git lists that was made anywhere
  // else. The button is the mouse's way to the same removal the key does, so it selects the row first:
  // the highlight is then on the worktree the question names.
  function worktreeLine(line: Extract<ManagerLine, { kind: 'worktree' }>): HTMLElement {
    const { worktree } = line;
    const { entry } = worktree;
    const item = document.createElement('li');
    item.className = 'manager-worktree';
    // The card's title first, in words, and the branch after it, quieter: the branch is the title cut
    // down to a slug, so leading with it put the same sentence on the row twice, the unreadable copy
    // first. With no card, the folder's name stands where the title would.
    const names = document.createElement('span');
    names.className = 'manager-worktree-names';
    const title = document.createElement('span');
    title.className = 'manager-worktree-title';
    title.textContent = entry?.reviewing ? `reviewing · ${worktree.title}` : worktree.title;
    const branch = document.createElement('span');
    branch.className = 'manager-worktree-branch';
    branch.textContent = worktree.branch;
    names.append(title, branch);
    const dirty = document.createElement('span');
    dirty.className = 'manager-dirty';
    writeDirty(dirty, worktree.worktreePath);
    const size = document.createElement('span');
    size.className = 'manager-size';
    size.textContent = formatSize(worktree.bytes);
    const age = document.createElement('span');
    age.className = 'manager-age';
    age.textContent = ageText(worktree);
    const pane = document.createElement('span');
    pane.className = 'manager-worktree-pane';
    pane.textContent = entry ? worktreePaneText(entry) : '';
    const remove = document.createElement('button');
    remove.className = 'manager-remove';
    remove.type = 'button';
    remove.textContent = 'Remove';
    // Out of the Tab order: the list is walked with the arrows, and a button Tab can land on is a
    // second place the keyboard can be that the highlight does not show.
    remove.tabIndex = -1;
    remove.addEventListener('click', (event) => {
      // Kept off the row, whose own click would go to the worktree's pane.
      event.stopPropagation();
      setSelection(rowElements.indexOf(item));
      options.onChanged();
      options.onRemoveWorktree(worktree);
    });
    item.append(names, dirty, size, age, pane, remove);
    return item;
  }

  // Only a project with something to show can be opened or shut: on a quiet row the key does nothing
  // rather than opening an empty gap. A row left open stays in the set while the project is quiet, so
  // it draws itself open again when one of its panes rings.
  function toggle(row: ManagerRow): void {
    if (!canOpen(row)) return;
    if (opened.has(row.slot)) opened.delete(row.slot);
    else opened.add(row.slot);
  }

  // Where the selection is and what it is on, always written together: set one without the other and
  // the next redraw hunts for a line the highlight is no longer on and drags it back.
  function setSelection(index: number): void {
    const key = lines[index] ? lineKey(lines[index]) : '';
    if (key !== selectedKey) previewFocused = null;
    selected = index;
    selectedKey = key;
  }

  // The rows flattened to the lines on screen, with the highlight put back onto the line it was on
  // wherever a project opening its panes has pushed it to. Both redraws start here, so neither can
  // leave the selection naming one row while it sits on another.
  function relayout(rows: readonly ManagerRow[]): void {
    lines = [...needLines(rows), ...managerLines(rows, opened, options.reads.worktreesOf), ...away.lines(rows)];
    setSelection(heldIndex(lines.map(lineKey), selectedKey, selected));
  }

  // The list does not wrap: holding Down stops on the last line rather than carrying you back to the
  // first project, which would be a jump you did not ask for. Nothing is redrawn for the arrow that
  // stops there — every row reads its pane's live screen as it is built, and rebuilding thirty of them
  // to move the highlight nowhere is what a held key would do thirty times a second.
  function move(direction: 'up' | 'down'): void {
    const next = clampIndex(selected + (direction === 'down' ? 1 : -1), lines.length - 1);
    if (next === selected) return;
    setSelection(next);
    options.onChanged();
  }

  // Enter and a click both land here, and the redraw is here rather than inside toggle so that a row
  // which opens nothing still redraws.
  function open(): void {
    const line = lines[selected];
    if (!line) return;
    if (previewFocused !== null) return answerFromPreview();
    if (line.kind === 'pane') return options.onJump(line.slot, line.pane.index);
    if (line.kind === 'need' || line.kind === 'away-event') {
      options.onNotice(options.onJumpNeed(line.kind === 'need' ? line.need : line.event));
      return options.onChanged();
    }
    if (line.kind === 'away') {
      away.toggle(line.part);
      return options.onChanged();
    }
    // A worktree with no pane, or in a project closed since, says so rather than looking like a key
    // that did nothing. A landing that worked takes back whatever the last one said.
    // Redrawn either way, so a click on a worktree that cannot be landed on still moves the highlight
    // to it; a landing that worked has left this page already.
    if (line.kind === 'worktree') {
      const { worktree } = line;
      options.onNotice(worktree.entry ? options.onJumpWorktree(worktree.entry) : noPaneText(worktree));
    }
    else toggle(line.row);
    options.onChanged();
  }

  // Everything the window did not claim: a typed character on a waiting row goes straight to that
  // pane — into a shell's pty, or as the digit picking a Claude screen's answer, which takes no other
  // key — so a menu is answered without leaving this page. A screen whose question is answered on the
  // screen itself has no answer target, so its keys fall through. The arrows and Enter never reach
  // here — the window's one lookup matches them first and stops them — and shortcuts.ts says which
  // keystrokes count as typed and why the rest are kept out.
  element.addEventListener('keydown', (event) => {
    if (!isBareCharacter(event)) return;
    const pane = lines[selected] ? answerTarget(lines[selected]) : null;
    if (!pane) return;
    event.preventDefault();
    // The highlight stays on the pane that was answered: the bell comes off it, but the row does not
    // go anywhere, so a second question from the same pane is answered without picking it again.
    options.onAnswer(pane.slot, pane.index, event.key);
  });

  return {
    element,
    render(rows: readonly ManagerRow[]): void {
      away.noteSeen();
      askReads(rows);
      relayout(rows);
      const anyOpen = rows.length > 0;
      empty.hidden = anyOpen;
      // Nothing is open, so there is nothing to list, add up or report. All of it goes, leaving the
      // sentence saying how to open a project on a page of its own.
      overview.element.hidden = !anyOpen;
      body.hidden = !anyOpen;
      drawPanels(rows, lines);
      const children: HTMLElement[] = [];
      const openings = groupOpenings(lines);
      rowElements = lines.map((line, index) => {
        const item = lineElement(line);
        if (index === selected) item.classList.add('highlighted');
        if (line.kind === 'need' || isAwayLine(line)) return item;
        if (line.kind !== 'project' && openings.has(index)) children.push(groupHead(line.kind));
        children.push(item);
        return item;
      });
      list.replaceChildren(...children);
      drawQueue(rowElements.slice(0, queueLength(lines)));
      drawPreview(rows);
      const from = awayStart(lines);
      away.draw(rowElements.slice(from), lines.slice(from), anyOpen);
      rowElements[selected]?.scrollIntoView({ block: 'nearest' });
    },
    // Every thirty seconds, so neither the ages nor the lines beside them freeze where they stand. A
    // pane printing calls nothing — the bytes go into the terminal and that is all — so without this
    // a quiet row's line only moves when a keystroke, a bell or an exit forces a whole redraw, and
    // the age sits beside it saying `just now` about text from ten minutes ago.
    // The spans are rewritten in place rather than the list rebuilt: rebuilding would scroll back
    // to the highlight and throw away the line you had selected to copy out, under someone who is
    // sitting there reading it. The state span is not touched — every state change ends in a full
    // redraw of its own.
    refreshRows(rows: readonly ManagerRow[]): void {
      // Written into the rows that are on screen, so this writes only while the fresh rows are those
      // rows. A project opened or a pane appeared means a full render is what caused it and a full
      // render is what draws it; writing into `rowElements` on a shape that moved would put one
      // pane's line on its neighbour. The lines themselves are taken, stale panes and all, because
      // the timestamps they hold are copies made when the row was last drawn.
      // A look starting on this draw, as when the window comes back from minimised with the page in
      // front, moves the mark, and only a full render redraws the line it changes.
      if (away.noteSeen()) return options.onChanged();
      // Ahead of the check below, because the overview is not rows: it adds up every open project
      // whatever the list underneath is doing, so a sweep that lands while a row is opening still
      // moves it.
      askReads(rows);
      const fresh = [...needLines(rows), ...managerLines(rows, opened, options.reads.worktreesOf), ...away.lines(rows)];
      drawPanels(rows, fresh);
      const refresh = queueRefresh(lines, fresh);
      if (refresh === 'render') return;
      // An agent going quiet puts an item on the queue with nothing else happening, so no other redraw
      // would ever draw it. manager.ts says when only the queue is rebuilt. A pane still asking that
      // prints moves the away line the same way: its asked event is dated by its last print.
      const oldQueue = queueLength(lines);
      const awayMoved = awayChanged(lines, fresh);
      // Kept, so the status bar reads the selected pane's age off the same numbers the row shows.
      lines = fresh;
      if (refresh === 'queue') {
        const queued = lines.slice(0, queueLength(lines)).map(lineElement);
        rowElements = withQueue(rowElements, oldQueue, queued);
        drawQueue(queued);
      }
      if (awayMoved) {
        const from = awayStart(lines);
        rowElements = [...rowElements.slice(0, from), ...lines.slice(from).map(lineElement)];
        away.draw(rowElements.slice(from), lines.slice(from), rows.length > 0);
      }
      if (refresh === 'queue' || awayMoved) {
        setSelection(heldIndex(lines.map(lineKey), selectedKey, selected));
        rowElements.forEach((item, index) => item.classList.toggle('highlighted', index === selected));
      }
      lines.forEach((line, index) => {
        const row = rowElements[index];
        // Rewritten with the rest: an agent spends while its state stays `quiet`, so a figure left out
        // of this redraw sits at what it was when the row was built. Writing them here is what lets a
        // sweep move a figure without the list being torn down and rebuilt under someone reading it.
        if (line.kind === 'project') {
          // Swapped only when a cell differs: the sweep runs over every row every half minute and
          // almost none of them have changed.
          const fresh = document.createElement('li');
          fresh.append(...projectCells(line));
          if (row && row.innerHTML !== fresh.innerHTML) row.replaceChildren(...fresh.childNodes);
          return;
        }
        if (line.kind === 'away') return;
        if (line.kind === 'away-event') {
          const age = row?.querySelector('.manager-age');
          if (age) age.textContent = paneAge(line.event.at);
          return;
        }
        if (line.kind === 'need') {
          const age = row?.querySelector('.manager-age');
          if (age) age.textContent = paneAge(line.need.since);
          return;
        }
        if (line.kind === 'worktree') {
          writeDirty(row?.querySelector('.manager-dirty'), line.worktree.worktreePath);
          const size = row?.querySelector('.manager-size');
          if (size) size.textContent = formatSize(line.worktree.bytes);
          const age = row?.querySelector('.manager-age');
          if (age) age.textContent = ageText(line.worktree);
          return;
        }
        const lastPrinted = row?.querySelector('.manager-last-printed');
        if (lastPrinted) lastPrinted.textContent = line.pane.lastPrinted();
        const age = row?.querySelector('.manager-age');
        if (age) age.textContent = paneAge(line.pane.lastPrintedAt);
        writeTokens(row, paneTokens(line.pane.tokens));
        writeMemory(row?.querySelector('.manager-memory'), line.pane);
      });
      drawPreview(rows);
    },
    statusLabel(): string {
      const line = lines[selected];
      if (!line) return '';
      if (previewFocused !== null && preview) {
        return `${preview.answers[previewFocused] ?? ''} · ${options.binding('manager-open')} gives it · ${options.binding('manager-select-left')} goes back to the list`;
      }
      const removeHint = ` · ${options.binding('manager-remove')} removes it`;
      const target = answerTarget(line);
      const answer = target === null ? '' : ` · type ${target.answers === 'digit' ? 'a listed digit' : 'a character'} to answer it`;
      if (line.kind === 'need') {
        const remove = removableWorktree(line) ? removeHint : '';
        const snooze = ` · ${options.binding('manager-snooze')} snoozes it`;
        return `${headingOf(line)}${remove}${snooze}${answer}`;
      }
      if (line.kind === 'away') return `${awayPartText(line.part, line.count)} while you were away · Enter ${line.open ? 'hides' : 'lists'} them`;
      if (line.kind === 'away-event') return `${line.event.project} · ${line.event.subject} · ${paneAge(line.event.at)} · Enter goes there`;
      if (line.kind === 'worktree') {
        const { worktree } = line;
        return `${worktree.branch} · ${dirtyText(worktree.worktreePath)} · ${formatSize(worktree.bytes)}${removeHint}`;
      }
      if (line.kind === 'pane') {
        const age = paneAge(line.pane.lastPrintedAt);
        return `${line.pane.name} · ${line.pane.state}${age === '' ? '' : ` · ${age}`}${answer}`;
      }
      return `${line.row.name} · ${alertSummary(line.row.panes)}`;
    },
    goToNextNeed(rows: readonly ManagerRow[]): string {
      // Asked here too, since the key works from pages where the list is never drawn: the boards and
      // the dirty check it needs are read now, and a press before they land sees the panes alone.
      askReads(rows);
      const { landedOn, reason } = nextLanding(currentNeeds(rows), lastNeedKey, options.onJumpNeed);
      if (landedOn !== null) lastNeedKey = landedOn;
      return reason;
    },
    runAction(action: Action): void {
      if (isActionOf(action, 'manager')) {
        switch (action.kind) {
          case 'manager-select': {
            const { direction } = action;
            if (previewFocused === null && (direction === 'up' || direction === 'down')) return move(direction);
            const next = previewFocus(previewFocused, direction, preview?.answers.length ?? 0);
            if (next === previewFocused) return;
            previewFocused = next;
            return options.onChanged();
          }
          case 'manager-open': return open();
          // manager.ts says which lines the removal key acts on.
          case 'manager-remove': {
            const entry = lines[selected] ? removableWorktree(lines[selected]) : null;
            if (entry) options.onRemoveWorktree(entry);
            return;
          }
          // The highlight stays where it was, on the row that moved up into the snoozed one's place.
          case 'manager-snooze': {
            const line = lines[selected];
            if (line?.kind !== 'need') return options.onNotice('Only a Needs you row can be snoozed');
            keepSnoozes(withSnoozed(snoozes, line.need, Date.now()));
            return options.onChanged();
          }
          case 'manager-wake':
            keepSnoozes({});
            return options.onChanged();
          case 'manager-queue':
            if (isQueueEmpty(queueFold(options.queue(), listedJobs(), Date.now()))) return options.onNotice('Nothing waits or runs');
            return toggleQueue();
          default: return action satisfies never;
        }
      }
      // A pane row closes its project, rather than doing nothing: the close key is aimed at a project
      // and the panes on screen are that project's, so the key means the same thing wherever the
      // highlight is inside the block. Which project a line belongs to is manager.ts's to answer.
      if (action.kind === 'project-close') {
        const slot = lines[selected] ? slotOfLine(lines[selected]) : null;
        if (slot !== null) options.onClose(slot);
      }
    },
  };
}
