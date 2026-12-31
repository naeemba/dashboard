import type { ChatEntry } from '../../shared/chat/chat-transcript';
import { paneAge } from '../../shared/manager/manager';
import type { Need, NeedLanding } from '../../shared/manager/needs-you';
import { piece } from './chat-foot-view';
import { foldedParts, heldPick, needsRows, seenRows, type NeedsRow } from './chat-needs';
import { createPickStrip } from './chat-pick-strip';
import type { FootWorkers } from './chat-workers-view';

// The strip over main's conversation of what needs you, what to check and what runs, its rows needsRows' to
// decide. Its key and its rows work as the task panel's do, both being a pick strip (chat-pick-strip.ts).
export type NeedsStrip = {
  element: HTMLElement;
  // The project's items, which only main's screen is ever given: a worker's strip stays hidden.
  give(needs: readonly Need[]): void;
  draw(): void;
  step(): void;
  // Folds the strip to one line, or opens it again.
  fold(): void;
  holdsKeyboard(): boolean;
};

type StripActions = {
  projectPath: string;
  question(): string | null;
  entries(): readonly ChatEntry[];
  goToNeed(need: NeedLanding): void;
  // The foot's count of workers and the popup it opens.
  workers: FootWorkers;
  // Selects the reply at that place in the conversation.
  showReply(index: number): void;
  onNotice(message: string): void;
};

const TOO_SHORT = 'This pane is too short to show what needs you. Make it taller first.';

export function createNeedsStrip(actions: StripActions, back: () => void): NeedsStrip {
  const strip = createPickStrip({
    back, open: openPicked, onNotice: actions.onNotice, tooShort: TOO_SHORT,
  });
  const { element } = strip;
  element.classList.add('chat-needs');
  // Kept per project, so it stays when main becomes another agent.
  const storageKey = `needs-folded:${actions.projectPath}`;
  let isFolded = localStorage.getItem(storageKey) !== null;
  let seen: ReadonlySet<string> = new Set();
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
    rows = needsRows(actions.question(), actions.entries(), needs, actions.workers.listed());
    strip.show(keys(), heldPick(before, keys(), strip.picked()));
    // Every paint asks, a streamed token included.
    seen = seenRows(rows, seen, isFolded);
    const parts = isFolded ? foldedParts(rows, seen) : null;
    const shape = JSON.stringify(parts ?? rows.map((row) => [row.key, row.said, row.text, row.label, paneAge(row.since)]));
    if (shape === built) return;
    built = shape;
    element.classList.toggle('folded', isFolded);
    // The line folded; every heading of the open strip is in the list, where each takes the last one's
    // place at the top as its rows scroll under it.
    strip.head.hidden = !isFolded;
    strip.list.hidden = isFolded;
    if (parts !== null) {
      strip.head.replaceChildren(...parts.flatMap((part, index) => [...(index > 0 ? [' · '] : []), piece(part.isLit ? 'lit' : '', part.text)]));
      return;
    }
    strip.fill(rows.flatMap((row, index) => [
      ...(row.heading !== rows[index - 1]?.heading ? [piece('chat-tasks-head', row.heading)] : []),
      rowElement(row),
    ]));
  }

  function openPicked(): void {
    const target = rows.find((row) => row.key === strip.picked())?.target;
    if (target === undefined) return;
    if (target === 'question') return back();
    if (target === 'workers') return actions.workers.open();
    if (!('reply' in target)) return actions.goToNeed(target);
    actions.showReply(target.reply);
    back();
  }

  function toggleFold(): void {
    isFolded = !isFolded;
    if (isFolded) localStorage.setItem(storageKey, 'folded');
    else localStorage.removeItem(storageKey);
    strip.show(keys(), null);
    draw();
    // A click on it took the keyboard from the box, and folded, its rows are out of sight, where the
    // arrows would still walk them.
    if (strip.holdsKeyboard()) back();
  }

  element.addEventListener('click', (event) => {
    if ((event.target as Element).closest('.chat-tasks-head')) toggleFold();
  });

  // Why a key of the strip's has nothing on screen to act on, or null.
  function notShown(): string | null {
    if (element.hidden) return 'Nothing here needs you.';
    if (!strip.isSquashed()) return null;
    if (actions.question() === null) return TOO_SHORT;
    return 'This pane is too short to show what needs you over an open question. Answer it first, or make the pane taller.';
  }

  return {
    element,
    give(next) {
      needs = next;
      draw();
    },
    draw,
    step() {
      const why = notShown();
      if (why !== null) return actions.onNotice(why);
      if (isFolded) toggleFold();
      // The pick is kept while a sheet or another window has the keyboard; a walk from the box starts over.
      if (!strip.holdsKeyboard()) strip.show(keys(), null);
      strip.step();
    },
    fold() {
      const why = notShown();
      if (why !== null) actions.onNotice(why);
      else toggleFold();
    },
    holdsKeyboard: strip.holdsKeyboard,
  };
}
