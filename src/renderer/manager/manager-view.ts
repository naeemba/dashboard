import type { Action } from '../../shared/keys/actions';
import { isActionOf } from '../keys/action-of';
import { clampIndex, heldIndex } from '../../shared/app/clamp-index';
import { formatSize } from '../../shared/ship/git-worktrees';
import {
  alertSummary, answerTarget, awayChanged, awayStart, isAwayLine, lineKey, paneAge, projectWorktrees, queueLength,
  queueRefresh, noPaneText, removableWorktree, slotOfLine, withQueue, type ManagerLine, type ManagerRow, type WorktreeTarget,
} from '../../shared/manager/manager';
import { countChips, createOverview } from './manager-panels';
import { focusedMember, headingOf, heldFocus, previewFocus, previewHint, previewOf, type Preview } from './preview';
import { columnNames, createPreviewPanel } from './preview-view';
import { NEED_LABELS, nextLanding, needsYou, type Need, type NeedLanding } from '../../shared/manager/needs-you';
import { listedJobs } from '../chat/chat-job-view';
import {
  cardCounts, FLEET_GLYPHS, lastEvent, openPullRequests, pullRequestText, workerGroups,
} from './fleet-row';
import { applySnoozes, snoozesAtLaunch, storedSnoozes, withSnoozed, type Snoozes } from './snooze';
import { createAway } from './away-view';
import { awayPartText } from '../../shared/manager/away';
import type { ManagerReads } from './manager-reads';
import { holdParts } from './hold-line';
import { isQueueEmpty, queueFold } from './queue-fold';
import { createQueueFoldView } from './queue-fold-view';
import type { QueueStanding } from '../../shared/workers/worker-roster';
import { isBareCharacter } from '../keys/shortcuts';
import { projectTokens } from '../../shared/usage/usage';
import { dirtyLabel } from '../../shared/ship/worktree-rows';
import type { JumpToWorktree } from '../ship/worktree-view';
import type { JobTail } from './job-tails';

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
  // Enter on a worktree in a project's preview: lands on its pane, or hands back the sentence saying why it could not —
  // the same answer the worktree dialog gets.
  onJumpWorktree: JumpToWorktree;
  // Enter on a queue item: wherever it points. The same answer as onJumpWorktree — a sentence when it
  // could not land, '' when it did.
  onJumpNeed(need: NeedLanding): string;
  // The removal key on a worktree. What is asked, and what is forced, is worktree-removal.ts's.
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
  // A failed job's log end, for its preview: undefined until read.
  jobTail(id: string): JobTail | undefined;
  // The snoozes as the records keep them: a choice about this screen, which nothing in main reads
  // (manager-decision-4). undefined when none were ever saved.
  snoozes: { read(): Promise<unknown>; write(snoozes: Record<string, number>): void };
};

export type ManagerView = {
  element: HTMLElement;
  // The rows are read from the renderer's pages, which are the live ones — the page holds none of its
  // own, so a bell that arrives while you are looking at it shows up on the next redraw.
  render(rows: readonly ManagerRow[]): void;
  // The in-place redraw, asked for by the timer and by a token sweep: the fields that change while the
  // list itself does not — a project row's figures, the ages, and the selected line's preview.
  refreshRows(rows: readonly ManagerRow[]): void;
  statusLabel(): string;
  // The manager's own keys, found by the window's one lookup and handed here. Same arrangement the
  // board has, and for the same reason: one place decides what every key on every screen does.
  runAction(action: Action): void;
  // The key that works from anywhere: does what Enter does on the next item in the queue, oldest
  // first and on past the one it last landed on, and hands back a sentence for the status bar: why
  // it could not land, that nothing is waiting, or ''.
  goToNextNeed(rows: readonly ManagerRow[]): string;
  // These projects' items on the queue, the snoozed left out, for the strip over a main. Asks git nothing:
  // a worktree's uncommitted files are as the manager last saw them.
  needsOf(rows: readonly ManagerRow[]): Need[];
  // A project's page closed: its board is read afresh when it opens again.
  forgetBoard(projectPath: string): void;
};

function textCell(className: string, text: string): HTMLElement {
  const cell = document.createElement('span');
  cell.className = className;
  cell.textContent = text;
  return cell;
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
  figure.append(name, textCell('manager-tokens', text));
  return figure;
}

// The names of the queue's columns, as a row of its own above its first item. It shares the grid of
// the rows under it, so each name sits over its column. Not a line the keyboard can land on: it is not
// in `lines`, and it takes no click.
const NEED_COLUMNS = ['Needs you', 'Project', 'What', 'Waiting'];

// Where 2.x kept the snoozes, in the window's own storage: read once, the first time the records hold none.
const SNOOZES_KEY = 'manager-snoozes';

// What the list itself holds; a project's panes and worktrees are in its preview (manager-decision-9).
type ListLine = Exclude<ManagerLine, { kind: 'pane' | 'worktree' }>;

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
    open();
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

  // Everything on the page that is not the list, from one place: both draws want it.
  function drawPanels(rows: readonly ManagerRow[]): void {
    const worktreePaths = rows.flatMap((row) => projectWorktrees(row, options.reads.worktreesOf(row.path)).map((each) => each.worktreePath));
    const budget = options.reads.budget();
    const queue = options.queue();
    overview.draw(rows, options.reads.dirtiness(), worktreePaths, budget, holdParts(budget?.usageLimit ?? null, queue));
    fold.draw(queueFold(queue, listedJobs(), Date.now()), queueUnfolded, options.binding('manager-queue'));
  }

  // Asked again by every draw: a pane's screen moves without its row changing. The keyboard leaves the
  // preview once the question it was answering has gone.
  function drawPreview(rows: readonly ManagerRow[]): void {
    const before = preview;
    const { reads } = options;
    preview = previewOf(lines[selected], { rows, boardOf: reads.boardOf, pullRequestsOf: reads.pullRequestsOf, worktreesOf: reads.worktreesOf, dirtyText, jobTail: options.jobTail });
    previewFocused = heldFocus(previewFocused, before, preview);
    element.classList.toggle('preview-focused', previewFocused !== null);
    previewPanel.draw(preview, previewFocused, preview ? previewHint(preview, previewFocused, options.binding) : '');
  }

  // Enter, or a click, on one of the preview's answers: the digit beside it, as if typed on the row.
  function answerFromPreview(): void {
    const target = lines[selected] ? answerTarget(lines[selected]) : null;
    if (target && previewFocused !== null) options.onAnswer(target.slot, target.index, String(previewFocused + 1));
  }

  // What the keys act on: the pane or worktree of a project's preview the keyboard is on, else the
  // selected line.
  function actingLine(): ManagerLine | undefined {
    return focusedMember(preview, previewFocused) ?? lines[selected];
  }

  function dirtyText(worktreePath: string): string {
    const { checked, dirty, unreadable } = options.reads.dirtiness();
    return dirtyLabel(worktreePath, checked, dirty, unreadable);
  }

  let lines: ListLine[] = [];
  // The element drawn for each line, by the line's index: the queue, the projects and the away line
  // are drawn into three lists.
  let rowElements: HTMLElement[] = [];
  let selected = 0;
  // What the selection is on, rather than where it is. An item joining the queue pushes the rows
  // down, and an index alone would slide the highlight onto a different line between you reading it and pressing
  // Enter — so the next redraw finds the same line again wherever it has moved to.
  let selectedKey = '';
  // The queue item the next-thing key last landed on, so the next press goes on to the one after it.
  let lastNeedKey: string | null = null;
  // The selected line's detail, and the item in it the keyboard is on, or null while on the list.
  let preview: Preview | null = null;
  let previewFocused: number | null = null;
  let snoozes: Snoozes = {};
  // What the records hold, as text; null until they have answered, since a save before then would write
  // over the ones they are about to give back.
  let stored: string | null = null;
  void options.snoozes.read().then((kept) => {
    stored = kept === undefined ? '' : JSON.stringify(kept);
    keepSnoozes({ ...snoozesAtLaunch(kept, localStorage.getItem(SNOOZES_KEY)), ...snoozes });
    options.onChanged();
  }, () => undefined);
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
    needsList.replaceChildren(...(items.length > 0 ? [columnNames('manager-group manager-group-need', NEED_COLUMNS), ...items] : []));
    needsNone.hidden = items.length > 0;
  }

  function keepSnoozes(next: Snoozes): void {
    snoozes = next;
    const kept = storedSnoozes(next);
    const text = JSON.stringify(kept);
    if (stored === null || text === stored) return;
    stored = text;
    options.snoozes.write(kept);
  }

  // Any line's element. Its click finds the line's place when it fires rather than when it was built:
  // the queue redraws on its own, and a row built before an item joined it sits one place further down.
  function lineElement(line: ListLine): HTMLElement {
    const item = isAwayLine(line) ? away.lineElement(line)
      : line.kind === 'need' ? needLine(line) : projectLine(line);
    // A click moves the selection to the row first and then does what Enter does there.
    item.addEventListener('click', () => {
      previewFocused = null;
      setSelection(rowElements.indexOf(item));
      open();
    });
    return item;
  }

  // The needs not snoozed. Every list of them is read here, so a snooze that woke is forgotten.
  function unsnoozed(rows: readonly ManagerRow[]): { shown: Need[]; hidden: number } {
    const now = Date.now();
    const machine = { jobs: listedJobs(), now };
    const all = needsYou(rows, options.reads.boardOf, options.reads.dirtiness().dirty, options.reads.pullRequestsOf, machine, options.reads.runsOf);
    const applied = applySnoozes(snoozes, all, now);
    keepSnoozes(applied.snoozes);
    return { shown: applied.shown, hidden: all.length - applied.shown.length };
  }

  // The same for the page's own list, whose count says what is hidden, whichever draw asked.
  function currentNeeds(rows: readonly ManagerRow[]): Need[] {
    const { shown, hidden } = unsnoozed(rows);
    snoozedCount.textContent = `${hidden} snoozed · ${options.binding('manager-wake')} shows them`;
    snoozedCount.hidden = hidden === 0;
    return shown;
  }

  function needLines(rows: readonly ManagerRow[]): ListLine[] {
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
      name, workers, countChips(cardCounts(board)), pullRequests,
      labelledTokens('5 hours', projectTokens(line.row.tokens)),
      textCell('manager-last-event', event ? `${event.kind} ${paneAge(event.at)}` : ''),
    ];
  }

  // Where the selection is and what it is on, always written together: set one without the other and
  // the next redraw hunts for a line the highlight is no longer on and drags it back.
  function setSelection(index: number): void {
    const key = lines[index] ? lineKey(lines[index]) : '';
    if (key !== selectedKey) previewFocused = null;
    selected = index;
    selectedKey = key;
  }

  // Every line the arrows walk: the queue, a line per project, the away line.
  function allLines(rows: readonly ManagerRow[]): ListLine[] {
    return [...needLines(rows), ...rows.map((row): ListLine => ({ kind: 'project', row })), ...away.lines(rows)];
  }

  // The lines on screen, with the highlight put back onto the line it was on wherever an item joining
  // the queue has pushed it to. Both redraws start here, so neither can leave the selection naming one
  // row while it sits on another.
  function relayout(rows: readonly ManagerRow[]): void {
    lines = allLines(rows);
    setSelection(heldIndex(lines.map(lineKey), selectedKey, selected));
  }

  // The list does not wrap: holding Down stops on the last line rather than carrying you back to the
  // first project, which would be a jump you did not ask for. Nothing is redrawn for the arrow that
  // stops there: a held key would rebuild the whole list thirty times a second to move the highlight
  // nowhere.
  function move(direction: 'up' | 'down'): void {
    const next = clampIndex(selected + (direction === 'down' ? 1 : -1), lines.length - 1);
    if (next === selected) return;
    setSelection(next);
    options.onChanged();
  }

  // Enter and a click both land here. On a project, the keyboard goes into its preview, onto the first
  // of its panes and worktrees (manager-decision-9); a project with neither still redraws, and the
  // preview, with nothing to walk, hands the keyboard back.
  function open(): void {
    const line = lines[selected];
    if (!line) return;
    if (previewFocused !== null) {
      const member = focusedMember(preview, previewFocused);
      return member ? openLine(member) : answerFromPreview();
    }
    if (line.kind === 'project') {
      previewFocused = 0;
      return options.onChanged();
    }
    openLine(line);
  }

  // What Enter does on any line but a project's.
  function openLine(line: ManagerLine): void {
    if (line.kind === 'pane') return options.onJump(line.slot, line.pane.index);
    if (line.kind === 'need' || line.kind === 'away-event') options.onNotice(options.onJumpNeed(line.kind === 'need' ? line.need : line.event));
    if (line.kind === 'away') away.toggle(line.part);
    // A worktree with no pane, or in a project closed since, says so rather than looking like a key
    // that did nothing. A landing that worked takes back whatever the last one said, and has left this
    // page already.
    if (line.kind === 'worktree') options.onNotice(line.worktree.entry ? options.onJumpWorktree(line.worktree.entry) : noPaneText(line.worktree));
    options.onChanged();
  }

  // Everything the window did not claim: a typed character on a waiting row goes straight to that
  // pane — into a shell's pty, or as the digit picking a Claude screen's answer, which takes no other
  // key — so a menu is answered without leaving this page. In a project's preview, the pane the
  // keyboard is on takes it. A screen whose question is answered on the screen itself has no answer
  // target, so its keys fall through. The arrows and Enter never reach
  // here — the window's one lookup matches them first and stops them — and shortcuts.ts says which
  // keystrokes count as typed and why the rest are kept out.
  element.addEventListener('keydown', (event) => {
    if (!isBareCharacter(event)) return;
    const acting = actingLine();
    const pane = acting ? answerTarget(acting) : null;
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
      drawPanels(rows);
      rowElements = lines.map((line, index) => {
        const item = lineElement(line);
        if (index === selected) item.classList.add('highlighted');
        return item;
      });
      list.replaceChildren(...rowElements.slice(queueLength(lines), awayStart(lines)));
      drawQueue(rowElements.slice(0, queueLength(lines)));
      drawPreview(rows);
      const from = awayStart(lines);
      away.draw(rowElements.slice(from), lines.slice(from), anyOpen);
      // In the preview the walked item scrolls itself into view; scrolling the list row too would pull
      // the page back up to the project on every Down.
      if (previewFocused === null) rowElements[selected]?.scrollIntoView({ block: 'nearest' });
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
      // rows. A project opened or closed means a full render is what caused it and a full render is
      // what draws it; writing into `rowElements` on a shape that moved would put one project's figures
      // on its neighbour. The lines themselves are taken, stale needs and all, because
      // the timestamps they hold are copies made when the row was last drawn.
      // A look starting on this draw, as when the window comes back from minimised with the page in
      // front, moves the mark, and only a full render redraws the line it changes.
      if (away.noteSeen()) return options.onChanged();
      // Ahead of the check below, because the overview is not rows: it adds up every open project
      // whatever the list underneath is doing, so a sweep that lands while the list's shape is changing
      // still moves it.
      askReads(rows);
      const fresh = allLines(rows);
      drawPanels(rows);
      const refresh = queueRefresh(lines, fresh);
      if (refresh === 'render') return;
      // An agent going quiet puts an item on the queue with nothing else happening, so no other redraw
      // would ever draw it. manager.ts says when only the queue is rebuilt. A pane still asking that
      // prints moves the away line the same way: its asked event is dated by its last print.
      const oldQueue = queueLength(lines);
      const awayMoved = awayChanged(lines, fresh);
      // Kept, so the status bar reads the selected need's age off the same numbers the row shows.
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
        if (line.kind === 'away-event') {
          const age = row?.querySelector('.manager-age');
          if (age) age.textContent = paneAge(line.event.at);
          return;
        }
        if (line.kind === 'need') {
          const age = row?.querySelector('.manager-age');
          if (age) age.textContent = paneAge(line.need.since);
        }
      });
      drawPreview(rows);
    },
    statusLabel(): string {
      const line = actingLine();
      if (!line) return '';
      const back = ` · ${options.binding('manager-select-left')} goes back to the list`;
      if (previewFocused !== null && preview && preview.members.length === 0) {
        return `${preview.items[previewFocused] ?? ''} · ${options.binding('manager-open')} gives it${back}`;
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
        return `${worktree.branch} · ${dirtyText(worktree.worktreePath)} · ${formatSize(worktree.bytes)}${removeHint}${back}`;
      }
      if (line.kind === 'pane') {
        const age = paneAge(line.pane.lastPrintedAt);
        return `${line.pane.name} · ${line.pane.state}${age === '' ? '' : ` · ${age}`}${answer}${back}`;
      }
      return `${line.row.name} · ${alertSummary(line.row.panes)} · ${options.binding('manager-open')} lists its terminals and worktrees`;
    },
    goToNextNeed(rows: readonly ManagerRow[]): string {
      // Asked here too, since the key works from pages where the list is never drawn: the boards and
      // the dirty check it needs are read now, and a press before they land sees the panes alone.
      askReads(rows);
      const { landedOn, reason } = nextLanding(currentNeeds(rows), lastNeedKey, options.onJumpNeed);
      if (landedOn !== null) lastNeedKey = landedOn;
      return reason;
    },
    needsOf(rows) {
      for (const row of rows) options.reads.readBoardOnce(row.path);
      return unsnoozed(rows).shown;
    },
    forgetBoard: options.reads.forgetBoard,
    runAction(action: Action): void {
      if (isActionOf(action, 'manager')) {
        switch (action.kind) {
          case 'manager-select': {
            const { direction } = action;
            if (previewFocused === null && (direction === 'up' || direction === 'down')) return move(direction);
            const next = previewFocus(previewFocused, direction, preview?.items.length ?? 0);
            if (next === previewFocused) return;
            previewFocused = next;
            return options.onChanged();
          }
          case 'manager-open': return open();
          // manager.ts says which lines the removal key acts on.
          case 'manager-remove': {
            const acting = actingLine();
            const entry = acting ? removableWorktree(acting) : null;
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
      // A need or an away event closes its project, rather than doing nothing: the close key is aimed
      // at a project, so it means the same thing on any line about one. Which project a line belongs
      // to is manager.ts's to answer.
      if (action.kind === 'project-close') {
        const slot = lines[selected] ? slotOfLine(lines[selected]) : null;
        if (slot !== null) options.onClose(slot);
      }
    },
  };
}
