import type { ChatTask } from '../../shared/chat/chat-tasks';
import type { Transcript } from '../../shared/chat/chat-transcript';
import type { ChatCommand } from '../../shared/keys/actions';
import { imageOverlay } from '../app/overlay';
import { drawEarlier, foldOf, PDF_TILE, redrawEntries, type DrawnEntry } from './chat-entries';
import { listedJobs } from './chat-job-view';
import { createLiveBlock } from './chat-live-view';
import { createLiveLineView } from './chat-live-line-view';
import { createPaintGate } from './chat-paint-gate';
import { revealed } from './chat-reveal';
import { fillReachesEnd, followsEnd, nearBottom, nearTop, wasResized } from './chat-scroll';
import { createSelection, isPressCommand } from './chat-selection';
import { createSummaryView } from './chat-summary-view';

// The conversation of a session screen: its entries, the block being written, the summary view over them,
// the selection and the scroll. It draws a Transcript and knows no agent, so today's Claude screen and the
// screen of the agents in the runner both hold one.

export type LogViewOptions = {
  // What the summary view's choice is kept under.
  viewKey: string;
  // The whole screen the log is in. Its prompt and foot are painted with the log, so it is in view while
  // any of it is, not only the log.
  screen: HTMLElement;
  // Everything a change puts on the screen, called at most once every PAINT_MS and only while it is in view.
  // It calls `draw`.
  paint(): void;
  openJobLog(id: string, log: string): void;
  openTask(task: ChatTask): void;
  openPdf(tile: HTMLElement): void;
  onNotice(message: string): void;
  // For a conversation read a page at a time: the screen came into view, and the reader is near the top of
  // what is drawn, by scrolling up there or as a paint finds it.
  onView?(): void;
  onTop?(asker: 'reader' | 'paint'): void;
};

export type LogView = {
  element: HTMLElement;
  drawn(): DrawnEntry[];
  // True for a folded or scrolled-out worker too, whose paints are held.
  onShownPage(): boolean;
  // Whether any of the screen is on the window.
  inView(): boolean;
  // Asks for a paint, and `paint` does one now, the log at its end with it if it was there.
  render(): void;
  paint(): void;
  // `turnStarted` is when the turn the live line counts began, null for none or one that waits on you.
  draw(transcript: Transcript, turnStarted: number | null): void;
  toEnd(): void;
  forgetSelection(): void;
  selectEntry(index: number): void;
  clear(): void;
  // The keys about the conversation. False for one that is not. Every key of the screen comes here first,
  // so the whole screen is up to date for the ones that are not too.
  runCommand(command: ChatCommand, attachments: HTMLElement): boolean;
};

const PAINT_MS = 80;

export function createLogView(options: LogViewOptions): LogView {
  const log = document.createElement('div');
  log.className = 'chat-log';
  const live = document.createElement('div');
  live.className = 'chat-entry chat-text chat-live';
  const liveLine = createLiveLineView(render, { job: options.openJobLog, task: options.openTask, turn: () => summary.openWorking() });
  log.append(live, liveLine.element);
  const summary = createSummaryView(log, options.viewKey, liveLine.element, () => keepSelection());
  const drawLive = createLiveBlock(live);

  let drawn: DrawnEntry[] = [];
  const selection = createSelection(() => drawn, summary.rows, options.onNotice);
  // The entries last drawn. A streamed token leaves them as they were, so the walk below is skipped.
  let drawnEntries: Transcript['entries'] = [];
  let painting = 0;
  let written = '';
  let paintedLive = '';

  // ponytail: content-visibility skips laying out what is off screen, and markdown is only rendered
  // for an entry once it comes near; every entry still has its box. Recycle boxes if a session long
  // enough to need it turns up.
  const unfilled = new Map<Element, () => void>();
  const nearScreen = new IntersectionObserver((seen) => {
    const reachesEnd = fillReachesEnd(seen, log.getBoundingClientRect().top);
    requestAnimationFrame(() => {
      for (const each of seen) {
        if (!each.isIntersecting) continue;
        nearScreen.unobserve(each.target);
        unfilled.get(each.target)?.();
        unfilled.delete(each.target);
      }
      // A fill lands after the paint that scrolled, so the entry it grew would hang below the end.
      if (reachesEnd) keepEnd();
    });
  }, { root: log, rootMargin: '800px 0px' });

  let inView = true;
  // A token arrives far more often than PAINT_MS, and each paint redraws the streaming block's unsettled tail.
  const paints = createPaintGate({ onScreen: () => inView, schedule: () => { if (!painting) painting = window.setTimeout(() => requestAnimationFrame(paint), PAINT_MS); } });
  function render(): void {
    paints.request();
  }
  function paint(): void {
    painting = 0;
    options.paint();
    keepEnd();
  }
  function paintNow(): void {
    paint();
    settle();
  }

  // The streaming block catches up with what has arrived a few characters a frame (chat-reveal.ts),
  // so a burst flows in rather than landing at once.
  let revealing = 0;

  // For an update, the log's size and place are read, and its end kept in view, only where the browser has the
  // page laid out already: in a scroll event, and in `settle` after a frame's layout. Read right after a write,
  // each update of each screen would lay the whole window out there and then. So whatever grows the log writes
  // in an animation frame, which comes after the scroll events: written before them, the new lines would put
  // the log far from its end and read as the reader having scrolled up.
  // `paintNow`, `toEnd`, the summary key and an earlier page coming in on top in `draw` do read right after a
  // write: each happens once in a while, so never call them for every update.
  let pinned = true;
  let scrolledTo = 0;
  log.addEventListener('scroll', () => {
    pinned = followsEnd(pinned, log, scrolledTo);
    // Keeping the end in view scrolls too, only down.
    reachTop(log.scrollTop < scrolledTo ? 'reader' : 'paint');
    scrolledTo = log.scrollTop;
    rememberSize();
  }, { passive: true });
  // At a scroll too: the height of entries not drawn yet is a guess, put right as they come near.
  let size = { clientWidth: 0, clientHeight: 0, scrollHeight: 0 };
  function rememberSize(): void {
    const { clientWidth, clientHeight, scrollHeight } = log;
    if (clientHeight > 0) size = { clientWidth, clientHeight, scrollHeight };
  }
  function reachTop(asker: 'reader' | 'paint'): void {
    if (options.onTop && inView && log.clientHeight > 0 && nearTop(log)) options.onTop(asker);
  }
  // A log under a hidden page or view has no layout, so a paint's scroll to the end does nothing there:
  // a reply that lands while the screen is out of sight would sit below the prompt once it is back. Its
  // box going from nothing to a size is the screen coming back, and a pinned log goes to its end then.
  const laidOut = new ResizeObserver(settle);
  laidOut.observe(log);
  // One signal for three ways out of sight: a hidden page is moved out of the window (index.css), a folded
  // worker has no box, and one scrolled out is clipped by its column. A pane covered by a zoomed one still
  // counts as in view. The last entry is the newest.
  new IntersectionObserver((entries) => {
    inView = entries[entries.length - 1].isIntersecting;
    paints.back();
    if (inView) options.onView?.();
  }).observe(options.screen);
  // What the reader just folded or unfolded, and whether the next settle looks where they left the log.
  let folding: Element | null = null;
  let lookForEnd = false;
  // A redraw opens a fold again too, which is not the reader's doing. Heard before the fold's own listener,
  // which may fold more, and looked at after the layout that follows both.
  log.addEventListener('toggle', (event) => {
    if (event.target !== folding) return;
    folding = null;
    if (pinned) return;
    lookForEnd = true;
    keepEnd();
  }, { capture: true });
  function settle(): void {
    // Either can leave the log at its very end with no scroll down to take it up again.
    if (lookForEnd || wasResized(log, size)) pinned ||= nearBottom(log);
    lookForEnd = false;
    rememberSize();
    if (pinned) log.scrollTop = log.scrollHeight;
    // A page too short to scroll sends no scroll event.
    reachTop('paint');
  }
  // Settles after the next layout: an element just given to an observer is reported whether it changed or not.
  function keepEnd(): void {
    laidOut.unobserve(log);
    laidOut.observe(log);
  }
  function reveal(): void {
    revealing = 0;
    paintedLive = revealed(paintedLive, written);
    drawLive(paintedLive);
    keepEnd();
    if (paintedLive === written) return;
    if (inView) revealing = requestAnimationFrame(reveal);
    else paints.request();
  }

  // A key acts on the rows drawn, the task panel's too, and a screen out of view has not drawn the newest.
  function paintOwed(): void {
    if (!inView) paintNow();
  }

  function fillLater(fresh: DrawnEntry & { fill: () => void }): void {
    unfilled.set(fresh.element, fresh.fill);
    nearScreen.observe(fresh.element);
  }

  // Work that folds under a selected message takes the selection to its worked row.
  function keepSelection(): void {
    const stand = summary.standIn(selection.row());
    if (stand !== selection.row()) selection.pick(stand);
  }

  // A click on an entry or a worked row moves the selection there; a tool call's or worked row's own
  // summary unfolds it, which is what the unfold key does on a selected one.
  log.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest('a')) return;
    folding = target?.closest('summary')?.parentElement ?? null;
    const row = summary.rows().find((each) => each.contains(target));
    if (row) selection.pick(row);
  });

  function showImage(attachments: HTMLElement): void {
    // An image first, as before there were tiles, then the first PDF.
    const index = selection.index();
    const chosen = index === null ? selection.row() ?? attachments : drawn[index].element;
    const image = chosen.querySelector('img');
    const tile = chosen.querySelector<HTMLElement>(`.${PDF_TILE}`);
    if (image) imageOverlay(image.src);
    else if (tile) options.openPdf(tile);
  }

  return {
    element: log,
    drawn: () => drawn,
    onShownPage: () => log.closest('[hidden]') === null,
    inView: () => inView,
    render,
    paint: paintNow,
    draw(transcript, turnStarted) {
      if (transcript.entries !== drawnEntries) {
        drawnEntries = transcript.entries;
        // Read only when a page may be coming in on top: it lays the log out.
        const below = drawn.length === 0 || drawn[0].entry === transcript.entries[0] ? 0 : log.scrollHeight - log.scrollTop;
        const { added, taken } = drawEarlier(drawn, transcript.entries, fillLater);
        selection.shift(added, taken);
        redrawEntries(drawn, transcript.entries, selection.index(), (element) => log.insertBefore(element, live), fillLater);
        summary.arrange(transcript.entries, drawn);
        keepSelection();
        // What was being read stays where it was under the page that came in above it.
        if (added > 0) log.scrollTop = log.scrollHeight - below;
      }
      written = transcript.live;
      if (written !== paintedLive && !revealing) reveal();
      summary.working(transcript.started);
      liveLine.draw({ entries: transcript.entries, jobs: listedJobs(), tasks: transcript.tasks, turnStarted, now: Date.now() });
    },
    // Also for what is drawn next, on a screen out of sight too.
    toEnd() {
      pinned = true;
      log.scrollTop = log.scrollHeight;
    },
    forgetSelection: () => selection.forget(),
    selectEntry(index) {
      paintOwed();
      selection.select(index);
    },
    clear() {
      for (const entry of drawn) entry.element.remove();
      summary.clear();
      nearScreen.disconnect();
      unfilled.clear();
      drawn = [];
      drawnEntries = [];
      pinned = true;
      selection.forget();
    },
    runCommand(command, attachments) {
      paintOwed();
      if (command === 'select-up') selection.walk(-1);
      else if (command === 'select-down') selection.walk(1);
      else if (command === 'summary') {
        const stand = summary.toggle(selection.row(), !pinned);
        if (stand) selection.pick(stand);
        // The other view can be short enough to show its end.
        lookForEnd = true;
        settle();
      } else if (command === 'unfold') {
        const chosen = selection.row();
        const fold = chosen ? foldOf(chosen) : null;
        if (fold) {
          folding = fold;
          fold.open = !fold.open;
        } else if (chosen === liveLine.element) liveLine.open();
      } else if (command === 'image') showImage(attachments);
      else if (isPressCommand(command)) selection.press(command);
      else return false;
      return true;
    },
  };
}
