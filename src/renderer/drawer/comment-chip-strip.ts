import { icon, iconOnlyButton } from '../app/icons';
import { attachmentKey } from '../chat/chat-attachment-keys';
import { isModified } from '../keys/shortcuts';
import { fitPanes, type Pane } from '../panes/pane';
import { chipLabel, commentPlace } from './comment-message';
import { paneChips, type LeavingMessage } from './comment-chips';
import { diffComments } from './comment-store';
import type { LineComment } from './line-comments';

// The comments that go with a pane's next message, a chip each: over the message box of a Claude or agent
// screen, and at the foot of a worker in a terminal, whose prompt can hold none. A chip pointed at, clicked
// or selected shows its comment whole over the strip; its x, or Delete, deletes the comment. The arrows
// walk them as they do the images (chat-attachment-keys.ts).

export type ChipStrip = {
  element: HTMLElement;
  count(): number;
  dropLast(): void;
  // Puts the selection on the last chip; false when there is none.
  select(): boolean;
  selecting(): boolean;
  leave(typed: string): LeavingMessage;
  back(text: string): string;
};

function previewOf(comment: LineComment): HTMLElement[] {
  const place = document.createElement('div');
  place.className = 'comment-preview-place';
  place.textContent = commentPlace(comment, paneChips.folderOf(comment.id));
  const lines = comment.quote.map((line) => {
    const quoted = document.createElement('div');
    quoted.className = `comment-preview-line ${{ '+': 'diff-added', '-': 'diff-removed' }[line[0]] ?? ''}`;
    quoted.textContent = line;
    return quoted;
  });
  const text = document.createElement('div');
  text.className = 'comment-preview-text';
  text.dir = 'auto';
  text.textContent = comment.text;
  return [place, ...lines, text];
}

// `back` gives the keyboard back to the pane; `drawn` is told how many there are after each drawing.
export function createChipStrip(pane: string, back: () => void, drawn: (count: number) => void = () => undefined): ChipStrip {
  const element = document.createElement('div');
  element.className = 'comment-chips';
  const list = document.createElement('div');
  list.className = 'comment-chip-list';
  const preview = document.createElement('div');
  preview.className = 'comment-preview';
  element.append(preview, list);
  let comments: LineComment[] = [];

  const selected = (): number => [...list.children].indexOf(document.activeElement as Element);

  function show(index: number): void {
    const comment = comments.at(index);
    preview.hidden = index < 0 || comment === undefined;
    preview.replaceChildren(...(preview.hidden || comment === undefined ? [] : previewOf(comment)));
  }

  function chip(comment: LineComment): HTMLElement {
    const made = document.createElement('span');
    made.className = 'comment-chip';
    made.tabIndex = -1;
    const label = document.createElement('span');
    label.className = 'comment-chip-label';
    label.dir = 'auto';
    label.textContent = chipLabel(comment);
    const remove = iconOnlyButton('comment-chip-remove', 'reset', 'Delete this comment (Delete)', () => {
      diffComments.remove(comment.id);
      back();
    });
    remove.tabIndex = -1;
    made.append(icon('comments'), label, remove);
    return made;
  }

  function draw(): void {
    comments = paneChips.on(pane);
    const at = selected();
    list.replaceChildren(...comments.map(chip));
    element.hidden = comments.length === 0;
    show(-1);
    // The one selected was drawn anew, or went from elsewhere with the keyboard on it.
    if (at !== -1) selectAt(comments.length === 0 ? null : Math.min(at, comments.length - 1));
    drawn(comments.length);
  }

  function selectAt(index: number | null): void {
    const made = index === null ? null : list.children[index];
    if (made instanceof HTMLElement) made.focus();
    else back();
  }

  const chipAt = (event: Event): number => [...list.children].findIndex((made) => made.contains(event.target as Node));
  list.addEventListener('mouseover', (event) => { if (chipAt(event) !== -1) show(chipAt(event)); });
  element.addEventListener('mouseleave', () => show(selected()));
  list.addEventListener('focusin', () => show(selected()));
  list.addEventListener('focusout', () => { if (!element.matches(':hover')) show(-1); });
  list.addEventListener('keydown', (event) => {
    const at = selected();
    if (at === -1 || isModified(event)) return;
    const answer = event.key === 'Escape' ? { remove: null, select: null } : attachmentKey(event.key, at, comments.length);
    if (answer === null) return;
    event.preventDefault();
    event.stopPropagation();
    // The key held down deletes one: there is no way back.
    if (answer.remove !== null && event.repeat) return;
    if (answer.remove !== null) diffComments.remove(comments[answer.remove].id);
    selectAt(answer.select);
  });

  paneChips.onChange(pane, draw);
  draw();

  return {
    element,
    count: () => comments.length,
    dropLast() {
      const last = comments.at(-1);
      if (last !== undefined) diffComments.remove(last.id);
    },
    select() {
      if (comments.length === 0) return false;
      selectAt(comments.length - 1);
      return true;
    },
    selecting: () => list.contains(document.activeElement),
    leave: (typed) => paneChips.leave(pane, typed),
    back: (text) => paneChips.back(pane, text),
  };
}

// The strip of a worker in a terminal, with a button that types the comments to it. The terminal gives up
// a row for it, so it is measured again. The keyboard on a chip is in the pane: `arrived`.
export function addPaneChips(pane: Pane, send: (root: string, pane: string) => void, arrived: () => void): void {
  let wasShown = false;
  const strip = createChipStrip(pane.id, () => pane.terminal.focus(), (count) => {
    if (count > 0 === wasShown) return;
    wasShown = count > 0;
    pane.element.classList.toggle('has-comments', wasShown);
    fitPanes([pane]);
  });
  strip.element.append(iconOnlyButton('comment-chips-send', 'forward', 'Send the comments (S in the changes)', () => {
    const [first] = paneChips.on(pane.id);
    pane.terminal.focus();
    send(first.root, pane.id);
  }));
  strip.element.addEventListener('focusin', arrived);
  pane.element.append(strip.element);
}
