import type { ChatEntry } from '../../shared/chat/chat-transcript';
import { paneAge } from '../../shared/manager/manager';
import type { Need, NeedLanding } from '../../shared/manager/needs-you';
import { piece } from './chat-foot-view';
import { heldPick, needsRows, type NeedsRow } from './chat-needs';
import { createPickStrip } from './chat-pick-strip';

// The strip over main's conversation of what needs you, what to check and what runs, its rows needsRows' to
// decide. Its key and its rows work as the task panel's do, both being a pick strip (chat-pick-strip.ts).
export type NeedsStrip = {
  element: HTMLElement;
  // The project's items, which only main's screen is ever given: a worker's strip stays hidden.
  give(needs: readonly Need[]): void;
  draw(): void;
  step(): void;
  holdsKeyboard(): boolean;
};

type StripActions = {
  question(): string | null;
  entries(): readonly ChatEntry[];
  goToNeed(need: NeedLanding): void;
  // The foot's count of workers and the popup it opens; left out for a screen whose foot has neither.
  workers?: { count(): string; open(): void };
  // Selects the reply at that place in the conversation.
  showReply(index: number): void;
  onNotice(message: string): void;
};

export function createNeedsStrip(actions: StripActions, back: () => void): NeedsStrip {
  const strip = createPickStrip({
    back, open: openPicked, onNotice: actions.onNotice,
    tooShort: 'This pane is too short to show what needs you. Make it taller to pick one.',
  });
  const { element } = strip;
  element.classList.add('chat-needs');
  let needs: readonly Need[] | null = null;
  let rows: NeedsRow[] = [];
  let built = '';

  const keys = () => rows.map((row) => row.key);

  function rowElement(row: NeedsRow): HTMLElement {
    const line = document.createElement('div');
    line.className = 'chat-task';
    line.dataset.key = row.key;
    line.title = row.said;
    line.append(piece('chat-task-name', row.text), piece('chat-task-detail', row.label), piece('chat-task-time', paneAge(row.since)));
    return line;
  }

  function draw(): void {
    if (needs === null) return;
    const before = keys();
    rows = needsRows(actions.question(), actions.entries(), needs, actions.workers?.count());
    strip.show(keys(), heldPick(before, keys(), strip.picked()));
    // Every paint asks, a streamed token included.
    const shape = JSON.stringify(rows.map((row) => [row.key, row.said, row.text, row.label, paneAge(row.since)]));
    if (shape === built) return;
    built = shape;
    // The first heading stays put over the rows; the others scroll with theirs.
    strip.head.textContent = rows[0]?.heading ?? '';
    strip.fill(rows.flatMap((row, index) => [
      ...(index > 0 && row.heading !== rows[index - 1].heading ? [piece('chat-tasks-head', row.heading)] : []),
      rowElement(row),
    ]));
  }

  function openPicked(): void {
    const target = rows.find((row) => row.key === strip.picked())?.target;
    if (target === undefined) return;
    if (target === 'question') return back();
    if (target === 'workers') return actions.workers?.open();
    if (!('reply' in target)) return actions.goToNeed(target);
    actions.showReply(target.reply);
    back();
  }

  return {
    element,
    give(next) {
      needs = next;
      draw();
    },
    draw,
    step() {
      if (element.hidden) return actions.onNotice('Nothing here needs you.');
      if (strip.isSquashed() && actions.question() !== null) {
        return actions.onNotice('This pane is too short to show what needs you over an open question. Answer it first, or make the pane taller.');
      }
      // The pick is kept while a sheet or another window has the keyboard; a walk from the box starts over.
      if (!strip.holdsKeyboard()) strip.show(keys(), null);
      strip.step();
    },
    holdsKeyboard: strip.holdsKeyboard,
  };
}
