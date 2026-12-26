import type { Board, Card } from '../../shared/board/board';
import type { PullRequestShown } from '../../shared/board/pull-request-status';
import { localTime, relativeAge } from '../../shared/app/age';
import type { CardFieldAction } from './card-fields';
import type { WindowField } from './card-window-edit';

// How the card's window is drawn, apart from what it does: board-detail.ts keeps the arrows, the
// clicks, the boxes and the writes, and hands a look what to draw. One look per value of
// `appearance.v3` (conventions-decision-1), so both answer the same keys.

export type WindowContent = {
  board: Board;
  card: Card;
  children: readonly Card[];
  pullRequest: PullRequestShown | undefined;
  // The title and the description, or the box one is being typed into. `empty` stands in for a
  // description nobody has written.
  title(): HTMLElement;
  notes(empty: string): HTMLElement;
  markdown(text: string, key: string): HTMLElement;
  // Puts an element on the arrows' walk, in the order these are called, title and notes included.
  stop(key: string, element: HTMLElement, act: () => void): void;
  // What Enter does on a field, and the list or message it opens is beside `anchor`.
  act(action: CardFieldAction, label: string, anchor: HTMLElement): void;
  goTo(id: string): void;
  addSubtask(): void;
  // The box a new subtask is being named in, or null.
  subtaskBox: HTMLElement | null;
  addComment(): void;
};

export type WindowLook = {
  draw(content: WindowContent): void;
  // The keys on the last line, for the field being typed into or for none.
  keys(editing: WindowField | null): (Node | string)[];
};

// A field keeps its key whichever look draws it: `a` finds Worked by through it.
export function fieldKey(label: string, action: CardFieldAction): string {
  return `field:${action.kind === 'pick' ? action.field : label}`;
}

// The class both looks give the comments' heading, which a scroll from the board's count lands on.
export const COMMENTS_HEADING = 'card-detail-comments';

// The trail, oldest first, so reading down it is reading the card's history in the order it
// happened. This is the only screen that shows it; the board only says how many there are.
export function commentEntries({ card, markdown }: WindowContent): HTMLElement[] {
  return (card.comments ?? []).map((comment, index) => {
    const entry = document.createElement('div');
    entry.className = 'card-detail-comment';
    const when = document.createElement('span');
    when.className = 'card-detail-comment-when';
    // A comment written by hand carries no date, and one the clock cannot read says nothing
    // rather than "Invalid Date" — the same ruling cardFields makes about a card's own stamps.
    const age = comment.at === undefined ? null : relativeAge(comment.at);
    when.textContent = age ?? '';
    if (age !== null) when.title = localTime(comment.at ?? '');
    entry.append(when, markdown(comment.body, `comment:${index}`));
    return entry;
  });
}
