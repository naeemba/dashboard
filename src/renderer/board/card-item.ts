import { cardById, type Board, type Card } from '../../shared/board/board';
import type { WorktreeEntry } from '../../shared/app/bridge';
import { PULL_REQUEST_WORDS, type PullRequestShown } from '../../shared/board/pull-request-status';
import { paneLabel } from '../../shared/panes/terminals';
import { counted } from '../../shared/workers/worker-roster';
import { capital } from '../app/capital';
import { icon, labelled, type IconName } from '../app/icons';
import { chip } from '../parts/button';
import { drawGlyph, priorityGlyph } from '../parts/glyphs';
import { part } from '../parts/part';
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

// One fact on the card's last row. `title` is for one whose words are short of what it means, or cut.
function fact(glyph: IconName, text: string, title = text, className?: string): HTMLElement {
  const drawn = chip(text, icon(glyph));
  if (className !== undefined) drawn.classList.add(className);
  drawn.title = title;
  return drawn;
}

// A mark with no words: what it means is its tooltip and what a screen reader reads.
function mark(className: string, title: string, content: Node | string): HTMLElement {
  const drawn = part('span', className, content);
  drawn.title = title;
  drawn.role = 'img';
  drawn.ariaLabel = title;
  return drawn;
}

export function cardItem(card: Card, selected: boolean, context: CardItemContext): HTMLElement {
  const item = document.createElement('li');
  const fields = drawnFields(context.board, card, context.pullRequestStatus, context.shown);
  const editing = selected ? context.editing : null;
  item.className = `board-card${selected ? ' selected' : ''}`;
  item.dataset.cardId = card.id;
  const words = part('div', 'board-card-words');
  // Which piece of work this card belongs to. Invisible from the column otherwise: a subtask is an
  // ordinary card sitting in an ordinary column, and nothing else on it says so.
  const parent = card.parent === null ? undefined : cardById(context.board, card.parent);
  if (parent) {
    words.append(labelled('p', 'board-parent', 'parent', parent.title));
  }
  // What this card has in flight on this machine. Not on the board and not in git: the card's
  // column on main is about what has merged, so without this a card an agent is working on sits in
  // Todo looking untouched — and gets shipped a second time.
  const { flying } = context;
  if (flying) {
    const pane = flying.pane === null ? 'no pane' : paneLabel(flying.pane);
    words.append(labelled('p', 'board-shipped', 'ship', `shipped · ${flying.branch} · ${pane}`));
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
    words.append(line);
  }
  words.append(editing === 'title' ? context.editor('title', card.title) : card.title);
  // Who is working it. The board is shared through the repository, so this is how one person sees the
  // card the other's agent has.
  const assignee = editing === 'assignee' ? undefined : fields.assignee;
  const person = assignee?.initials === undefined ? null : mark('board-person', assignee.label, assignee.initials);
  item.append(part('div', 'board-card-head', words, person));
  // A description shows on the card rather than behind a keystroke: the point of writing one down is
  // reading it without asking. A card with none takes no room for it.
  if (editing === 'notes') {
    item.append(context.editor('notes', card.notes));
  } else if (card.notes !== '') {
    item.append(part('p', 'board-notes', card.notes));
  }
  // A box open on a field stands over the last row, which leaves that field out meanwhile. The pull
  // request's number goes into it bare: you type 14, and flightParts is what puts the # back.
  if (editing === 'comment') item.append(context.editor('comment', ''));
  else if (editing === 'branch' || editing === 'pullRequest' || editing === 'assignee') {
    item.append(context.editor(editing, String(card[editing] ?? '')));
  }
  const { pullRequestStatus: status } = context;
  const facts: HTMLElement[] = [];
  if (fields.priority !== undefined) facts.push(mark('base-chip board-priority', `${capital(fields.priority)} priority`, drawGlyph(priorityGlyph(fields.priority))));
  if (fields.subtasks !== undefined) facts.push(fact(DISPLAY_GLYPHS.subtasks, fields.subtasks, `${fields.subtasks} subtasks finished`));
  if (fields.milestone !== undefined) facts.push(fact(DISPLAY_GLYPHS.milestone, fields.milestone));
  if (fields.pullRequest !== undefined && editing !== 'pullRequest') {
    facts.push(fact(DISPLAY_GLYPHS.pullRequest, fields.pullRequest, status ? PULL_REQUEST_WORDS[status] : undefined, status ? `pull-request-${status}` : undefined));
  }
  // The trail, as a count: the comments are read in the card's window, which a click here opens at them.
  if (fields.comments !== undefined && editing !== 'comment') {
    facts.push(fact(DISPLAY_GLYPHS.comments, String(fields.comments), counted(fields.comments, 'comment'), 'board-comments'));
  }
  if (assignee?.agent !== undefined) facts.push(fact('claude', assignee.agent, assignee.label));
  if (fields.age !== undefined) facts.push(fact(DISPLAY_GLYPHS.age, fields.age));
  // Last, as a long one takes a row to itself.
  if (fields.branch !== undefined && editing !== 'branch') facts.push(fact(DISPLAY_GLYPHS.branch, fields.branch));
  if (facts.length > 0) item.append(part('div', 'board-facts', ...facts));
  return item;
}
