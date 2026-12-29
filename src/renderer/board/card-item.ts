import { cardById, isFinishedColumn, isWaitingColumn, type Board, type Card } from '../../shared/board/board';
import type { WorktreeEntry } from '../../shared/app/bridge';
import type { PullRequestShown } from '../../shared/board/pull-request-status';
import { paneLabel } from '../../shared/panes/terminals';
import { labelled, type IconName } from '../app/icons';
import { DISPLAY_GLYPHS, drawnFields, type DisplayField } from './card-display';
import type { EditableField } from './card-editor';
import type { RunLine } from './run-line';

// One card as the board draws it, DOM only: the view adds the drag and the click.
export type CardItemContext = {
  board: Board;
  // The box open on the selected card, or null.
  editing: EditableField | null;
  flying: WorktreeEntry | undefined;
  // What the card says of its column's run, or null.
  run: RunLine | null;
  pullRequestStatus: PullRequestShown['status'] | undefined;
  // The fields every card on the board draws. A box open on one is drawn whatever this says.
  shown: readonly DisplayField[];
  editor(field: EditableField, value: string): HTMLElement;
};

const RUN_GLYPHS: Record<RunLine['look'], IconName> = { waits: 'warn', passed: 'done', on: 'doing', none: 'refresh' };

export function cardItem(card: Card, selected: boolean, context: CardItemContext): HTMLElement {
  const item = document.createElement('li');
  const fields = drawnFields(context.board, card, context.pullRequestStatus, context.shown);
  // The priority rides on the card as a class so board.css owns which colour each one is.
  item.className = `board-card${fields.priority ? ` priority-${fields.priority}` : ''}${selected ? ' selected' : ''}`;
  item.dataset.cardId = card.id;
  // Which piece of work this card belongs to. Invisible from the column otherwise: a subtask is an
  // ordinary card sitting in an ordinary column, and nothing else on it says so.
  const parent = card.parent === null ? undefined : cardById(context.board, card.parent);
  if (parent) {
    item.append(labelled('p', 'board-parent', 'parent', parent.title));
  }
  // What this card has in flight on this machine. Not on the board and not in git: the card's
  // column on main is about what has merged, so without this a card an agent is working on sits in
  // Todo looking untouched — and gets shipped a second time.
  //
  // A worktree that is reviewing says so. The card is in Review by then, which says the work is
  // finished; what the badge adds is that a pane on this machine is the thing reviewing it, so the
  // pull request is not sitting there waiting for you.
  const { flying } = context;
  if (flying) {
    const pane = flying.pane === null ? 'no pane' : paneLabel(flying.pane);
    item.append(labelled('p', 'board-shipped', flying.reviewing ? 'review' : 'ship',
      `${flying.reviewing ? 'reviewing' : 'shipped'} · ${flying.branch} · ${pane}`));
  }
  const { run } = context;
  if (run !== null) {
    const line = labelled('p', `board-run ${run.look}`, RUN_GLYPHS[run.look], run.text);
    if (run.offer !== null) {
      const offer = document.createElement('span');
      offer.className = 'board-run-offer';
      offer.textContent = run.offer.text;
      line.lastElementChild?.append(' ', offer);
    }
    item.append(line);
  }
  item.append(selected && context.editing === 'title' ? context.editor('title', card.title) : card.title);
  // A description shows on the card rather than behind a keystroke: the point of writing one down is
  // reading it without asking. A card with none takes no room for it.
  if (selected && context.editing === 'notes') {
    item.append(context.editor('notes', card.notes));
  } else if (card.notes !== '') {
    const notes = document.createElement('p');
    notes.className = 'board-notes';
    notes.textContent = card.notes;
    item.append(notes);
  }
  if (fields.milestone !== undefined) item.append(labelled('p', 'board-fact', DISPLAY_GLYPHS.milestone, fields.milestone));
  // The trail, as a count. The comments themselves are read in the card's window, which a click on
  // this line opens at them: a card with a long conversation on it would otherwise be a column of
  // its own, and the board is meant to be read at a glance. Without this line nothing on the board
  // says there is anything to open.
  if (selected && context.editing === 'comment') {
    item.append(context.editor('comment', ''));
  } else if (fields.comments !== undefined) {
    item.append(labelled('p', 'board-comments', DISPLAY_GLYPHS.comments, fields.comments));
  }
  // What the card is in flight as: the branch, then the pull request it opened. Both are typed in,
  // and a card with neither takes no room for them. Without this the board can list a Doing column
  // and still not say which of those cards has anything on a branch.
  if (selected && (context.editing === 'branch' || context.editing === 'pullRequest')) {
    // The number goes into the box bare: you type 14, and flightParts is what puts the # back.
    item.append(context.editor(context.editing, String(card[context.editing] ?? '')));
  } else if (fields.flight !== undefined) {
    item.append(labelled('p', 'board-flight', DISPLAY_GLYPHS[fields.flight.field], fields.flight.text));
  }
  // Who is working it: the person whose Dashboard took it and the agent there. The board is shared
  // through the repository, so this is how one person sees the card the other's agent has.
  if (selected && context.editing === 'assignee') {
    item.append(context.editor('assignee', card.assignee ?? ''));
  } else if (fields.assignee !== undefined) {
    item.append(labelled('p', 'board-fact', DISPLAY_GLYPHS.assignee, fields.assignee));
  }
  if (fields.age !== undefined) item.append(labelled('p', 'board-fact', DISPLAY_GLYPHS.age, fields.age));
  // One segment per child, coloured by the column it is in: finished (isFinishedColumn), not started,
  // or under way.
  const columns = fields.subtasks;
  if (columns.length > 0) {
    const finished = new Set(columns.filter((columnIndex) => isFinishedColumn(context.board, columnIndex)));
    const bar = document.createElement('p');
    bar.className = 'board-progress';
    for (const columnIndex of columns) {
      const segment = document.createElement('span');
      segment.className = finished.has(columnIndex) ? 'done' : isWaitingColumn(context.board, columnIndex) ? 'waiting' : 'underway';
      bar.append(segment);
    }
    const count = document.createElement('span');
    count.className = 'board-progress-count';
    count.textContent = `${columns.filter((columnIndex) => finished.has(columnIndex)).length}/${columns.length}`;
    bar.append(count);
    item.append(bar);
  }
  return item;
}
