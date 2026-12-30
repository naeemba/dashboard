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
import { fillReachesEnd, nearBottom, nearTop } from './chat-scroll';
import { createSelection } from './chat-selection';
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
  // It calls `draw`, and `keepEnd` last.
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
  // Asks for a paint, and `paint` does one now.
  render(): void;
  paint(): void;
  // `turnStarted` is when the turn the live line counts began, null for none or one that waits on you.
  draw(transcript: Transcript, turnStarted: number | null): void;
  keepEnd(): void;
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
    for (const each of seen) {
      if (!each.isIntersecting) continue;
      nearScreen.unobserve(each.target);
      unfilled.get(each.target)?.();
      unfilled.delete(each.target);
    }
    // A fill lands after the paint that scrolled, so the entry it grew would hang below the end.
    if (fillReachesEnd(seen, log.getBoundingClientRect().top)) keepEnd();
  }, { root: log, rootMargin: '800px 0px' });

  let inView = true;
  // A token arrives far more often than PAINT_MS, and each paint reads the layout and redraws the streaming
  // block's unsettled tail.
  const paints = createPaintGate({ onScreen: () => inView, schedule: () => { if (!painting) painting = window.setTimeout(paint, PAINT_MS); } });
  function render(): void {
    paints.request();
  }
  function paint(): void {
    painting = 0;
    options.paint();
    // A page too short to scroll sends no scroll event.
    reachTop('paint');
  }

  // The streaming block catches up with what has arrived a few characters a frame (chat-reveal.ts),
  // so a burst flows in rather than landing at once.
  // Whether the log sits at its end is kept from its scroll events rather than read each frame, which
  // would force a layout right after the last frame's write.
  let revealing = 0;
  let pinned = true;
  let scrolledTo = 0;
  log.addEventListener('scroll', () => {
    pinned = nearBottom(log);
    // Keeping the end in view scrolls too, only down.
    reachTop(log.scrollTop < scrolledTo ? 'reader' : 'paint');
    scrolledTo = log.scrollTop;
  }, { passive: true });
  function reachTop(asker: 'reader' | 'paint'): void {
    if (options.onTop && inView && log.clientHeight > 0 && nearTop(log)) options.onTop(asker);
  }
  // A log under a hidden page or view has no layout, so a paint's scroll to the end does nothing there:
  // a reply that lands while the screen is out of sight would sit below the prompt once it is back. Its
  // box going from nothing to a size is the screen coming back, and a pinned log goes to its end then.
  new ResizeObserver(keepEnd).observe(log);
  // One signal for three ways out of sight: a hidden page is moved out of the window (index.css), a folded
  // worker has no box, and one scrolled out is clipped by its column. A pane covered by a zoomed one still
  // counts as in view. The last entry is the newest.
  new IntersectionObserver((entries) => {
    inView = entries[entries.length - 1].isIntersecting;
    paints.back();
    if (inView) options.onView?.();
  }).observe(options.screen);
  function keepEnd(): void {
    if (pinned) log.scrollTop = log.scrollHeight;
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
    if (!inView) options.paint();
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
    paint,
    draw(transcript, turnStarted) {
      if (transcript.entries !== drawnEntries) {
        drawnEntries = transcript.entries;
        // Read only when a page may be coming in on top: it lays the log out.
        const below = drawn[0]?.entry === transcript.entries[0] ? 0 : log.scrollHeight - log.scrollTop;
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
    keepEnd,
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
      selection.forget();
    },
    runCommand(command, attachments) {
      paintOwed();
      if (command === 'select-up') selection.walk(-1);
      else if (command === 'select-down') selection.walk(1);
      else if (command === 'summary') {
        const stand = summary.toggle(selection.row(), !pinned);
        if (stand) selection.pick(stand);
        keepEnd();
      } else if (command === 'unfold') {
        const chosen = selection.row();
        const fold = chosen ? foldOf(chosen) : null;
        if (fold) fold.open = !fold.open;
        else if (chosen === liveLine.element) liveLine.open();
      } else if (command === 'image') showImage(attachments);
      else if (command === 'copy' || command === 'copy-rich' || command === 'copy-markdown' || command === 'link') selection.press(command);
      else return false;
      return true;
    },
  };
}
