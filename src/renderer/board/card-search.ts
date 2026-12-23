import {
  BACKLOG_COLUMN, DOING_COLUMN, REVIEW_COLUMN, SHIP_COLUMN, TODO_COLUMN,
  isColumnNamed, isFinishedColumnName, pullRequestLabel, type Board, type Card, type Column,
} from '../../shared/board/board';
import { ranked, type SearchRow } from '../../shared/app/fuzzy';
import { relativeAge, timeOf } from '../../shared/app/age';

// One card offered by the search, as a row of the same dialog the project picker is: the name is the
// card's title and choosing it answers with the card's id. Its column and priority are chips beside
// the title; `detail` is when it last changed, its pull request or else its branch, and — when it was
// the card's writing rather than its title that matched — the line the query was found in, so the
// list says why a card is in it. Its description is the preview beside the list.
export type CardRow = SearchRow<string>;

// The columns still in play, in the order the search lists them: the work under way, then what is
// waiting on someone to look, then what is picked and what is not. A column of the board's own that
// is none of these comes after them, and Done and Cancelled last.
const LIVE_COLUMNS = [DOING_COLUMN, REVIEW_COLUMN, SHIP_COLUMN, TODO_COLUMN, BACKLOG_COLUMN];

// How many finished cards opening the search lists before anything is typed. A board keeps hundreds in
// Done, and a list that buries the live cards under them is the heap the search is meant to replace;
// an older one is a word away.
export const RECENT_FINISHED = 20;

type Placed = { card: Card; column: string };

function changedTime(card: Card): number | undefined {
  return timeOf(card.updatedAt) ?? timeOf(card.createdAt);
}

function placedIn(column: Column): Placed[] {
  return column.cards.map((card) => ({ card, column: column.name }));
}

// Every card, the live ones by LIVE_COLUMNS and each column in its board order, then the finished ones
// most recently changed first.
function liveFirst(board: Board): { live: Placed[]; finished: Placed[] } {
  const rank = (name: string) => {
    const at = LIVE_COLUMNS.findIndex((live) => isColumnNamed(name, live));
    return at === -1 ? LIVE_COLUMNS.length : at;
  };
  const [finishedColumns, liveColumns] = [true, false]
    .map((finished) => board.columns.filter((column) => isFinishedColumnName(column.name) === finished));
  const live = liveColumns.sort((one, other) => rank(one.name) - rank(other.name)).flatMap(placedIn);
  // Each card's time read once, not on every comparison: this runs on every keystroke.
  const finished = finishedColumns.flatMap(placedIn)
    .map((placed) => ({ placed, time: changedTime(placed.card) ?? 0 }))
    .sort((one, other) => other.time - one.time)
    .map(({ placed }) => placed);
  return { live, finished };
}

function cardRow({ card, column }: Placed, now: number, line?: string): CardRow {
  const changed = changedTime(card);
  const flight = card.pullRequest === undefined ? card.branch : pullRequestLabel(card.pullRequest);
  return {
    name: card.title,
    tags: [
      { text: column },
      // The card window's priority chip, in the colour board.css gives the card's stripe.
      { text: card.priority, className: `card-detail-chip priority-${card.priority}` },
    ],
    // The age first and the line last: a branch or a line can be long, and the row cuts what is last.
    detail: [changed === undefined ? undefined : relativeAge(changed, now) ?? undefined, flight, line]
      .filter((part) => part !== undefined).join(' · '),
    choice: card.id,
    preview: card.notes === '' ? 'No description.' : card.notes,
  };
}

// A card's writing, line by line: the description first, then the trail oldest first, which is the
// order both are read in everywhere else.
function writtenLines(card: Card): string[] {
  return [card.notes, ...(card.comments ?? []).map((comment) => comment.body)]
    .flatMap((text) => text.split('\n'))
    .map((line) => line.trim())
    .filter((line) => line !== '');
}

// The first line of the card's writing holding the query as it was typed. Literal, where a title is
// matched as a subsequence: a description is a paragraph, and a subsequence of letters spread over a
// paragraph matches almost every card there is — a search that answers "all of them" is not a search.
function writtenMatch(card: Card, query: string): string | null {
  return writtenLines(card).find((line) => line.toLowerCase().includes(query)) ?? null;
}

// What the search offers for a query: the cards whose titles match, tightest first, then the cards
// whose description or trail holds it, live cards ahead of finished ones among equals.
//
// Titles come first whatever the match was worth. Searching a board is nearly always looking for a
// card you already know the name of; a card that merely mentions the word is the second question, and
// putting the two in one ranking would let a loose title match and a solid mention trade places as
// you type.
//
// An empty query offers every live card and the most recently finished ones, so opening the search
// and pressing nothing is what is going on, not the whole board.
export function cardRows(board: Board, query: string, now = Date.now()): CardRow[] {
  const { live, finished } = liveFirst(board);
  const written = query.trim().toLowerCase();
  if (written === '') return [...live, ...finished.slice(0, RECENT_FINISHED)].map((placed) => cardRow(placed, now));
  const placed = [...live, ...finished];
  const titled = ranked(placed, ({ card }) => card.title, query);
  const matched = new Set(titled.map(({ card }) => card));
  const mentions = placed.flatMap((each) => {
    const line = matched.has(each.card) ? null : writtenMatch(each.card, written);
    return line === null ? [] : [cardRow(each, now, line)];
  });
  return [...titled.map((each) => cardRow(each, now)), ...mentions];
}
