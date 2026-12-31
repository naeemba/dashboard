import './chat-tasks.css';
import type { ChatEntry } from '../../shared/chat/chat-transcript';
import { paneAge } from '../../shared/manager/manager';
import type { Need, NeedLanding } from '../../shared/manager/needs-you';
import { caselessKey, isModified } from '../keys/shortcuts';
import { piece } from './chat-foot-view';
import { needsRows, type NeedsRow } from './chat-needs';
import { movedRow, nextRow } from './chat-task-panel';

// The Needs you strip over main's conversation, its rows needsRows' to decide. Its key and its rows work as
// the task panel's do (chat-task-strip.ts), and it is drawn in the same styles.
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
  // Selects the reply at that place in the conversation.
  showReply(index: number): void;
  onNotice(message: string): void;
};

export function createNeedsStrip(actions: StripActions, back: () => void): NeedsStrip {
  const element = document.createElement('div');
  element.className = 'chat-tasks';
  element.tabIndex = -1;
  element.hidden = true;
  const list = document.createElement('div');
  list.className = 'chat-tasks-rows';
  element.append(piece('chat-tasks-head', 'Needs you'), list);
  let needs: readonly Need[] | null = null;
  let rows: NeedsRow[] = [];
  let selected: string | null = null;
  let built = '';

  const holdsKeyboard = () => element.contains(document.activeElement);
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
    rows = needsRows(actions.question(), actions.entries(), needs);
    // Asked first: the browser lets go of the focus as the strip is hidden.
    const held = holdsKeyboard();
    element.hidden = rows.length === 0;
    if (element.hidden && held) back();
    // Every paint asks, a streamed token included.
    const shape = JSON.stringify(rows.map((row) => [row.key, row.said, row.text, paneAge(row.since)]));
    if (shape === built) return;
    built = shape;
    list.replaceChildren(...rows.map(rowElement));
    mark();
  }

  function mark(): void {
    for (const line of list.querySelectorAll<HTMLElement>('.chat-task')) line.classList.toggle('selected', line.dataset.key === selected);
    list.querySelector('.selected')?.scrollIntoView({ block: 'nearest' });
  }

  function pick(key: string | null): void {
    selected = key;
    mark();
  }

  function openPicked(): void {
    const target = rows.find((row) => row.key === selected)?.target;
    if (target === undefined) return;
    if (target === 'question') return back();
    if (!('reply' in target)) return actions.goToNeed(target);
    actions.showReply(target.reply);
    back();
  }

  element.addEventListener('click', (event) => {
    const line = (event.target as Element).closest<HTMLElement>('[data-key]');
    if (!line) return;
    pick(line.dataset.key ?? null);
    openPicked();
  });

  element.addEventListener('keydown', (event) => {
    if (isModified(event)) return;
    const key = caselessKey(event.key);
    if (key === 'ArrowUp') pick(movedRow(keys(), selected, -1));
    else if (key === 'ArrowDown') pick(movedRow(keys(), selected, 1));
    else if (key === 'Enter') openPicked();
    else return;
    event.preventDefault();
  });

  element.addEventListener('focusout', () => pick(null));

  return {
    element,
    give(next) {
      needs = next;
      draw();
    },
    draw,
    step() {
      if (element.hidden) return actions.onNotice('Nothing here needs you.');
      if (!element.checkVisibility()) return actions.onNotice('This pane is too short to show what needs you. Make it taller to pick one.');
      pick(nextRow(keys(), selected));
      if (selected === null) back();
      else element.focus();
    },
    holdsKeyboard,
  };
}
