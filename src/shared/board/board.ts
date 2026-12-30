import { clampIndex } from '../app/clamp-index';
import type { Refused } from '../app/bridge';
import { COLUMN_TARGETS, columnMeaning, columnMistake, hasUnclearPullRequest, PULL_REQUEST_SETTINGS, textToAgree, type ColumnMeaning, type ColumnType, type PullRequestSetting } from './column-type';

// Highest first: this is the order `p` cycles through, and the order a board sorted by priority draws.
export const PRIORITIES = ['urgent', 'high', 'medium', 'low'] as const;
export type Priority = typeof PRIORITIES[number];
// What a new card gets. Every card has one rather than an optional none, so a column can always be
// sorted and a card always draws its colour.
export const DEFAULT_PRIORITY: Priority = 'medium';

// One thing said about a card, and when it was said. Appended and never rewritten, so a finding an
// agent records cannot take out what somebody typed by hand — which is the whole difference between
// this and `notes`, the one field both of them edit in place.
//
// No author. Nothing in the app knows who is typing and an agent could write whatever it liked, so a
// name here would be a field nobody could trust.
//
// `at` is absent when nobody knows, the way createdAt is: a line written into the file by hand has no
// time on it, and stamping it on read would have every old comment claiming the moment the app first
// opened the board.
export type CardComment = { at?: string; body: string };

export type Card = {
  id: string;
  title: string;
  notes: string;
  priority: Priority;
  // The id of the card this one belongs to, or null. This single field is the whole relation: a
  // parent keeps no list of its children, because two halves that have to agree eventually will not.
  parent: string | null;
  // When the card was written, and when one of its own fields last changed. Both ISO strings, and
  // both absent rather than null when nothing knows: a board written before these existed, or a card
  // hand-written without them, must read as unknown. Fill them in on read and every card on an old
  // board claims to have been created the first time this version opened it.
  createdAt?: string;
  updatedAt?: string;
  // The branch the work is on, and the pull request it opened. Typed, or written by the app: a ship
  // records the branch, and the app finds the pull request from it through `gh`
  // (pull-request-column.ts).
  branch?: string;
  pullRequest?: number;
  // Who is working the card: the person whose Dashboard took it (their git user.name) and the agent
  // doing it there (`terminal 3`, `main`). Two flat strings rather than one record, so the merge and
  // every "nothing changed" check compare them as they compare a branch. Written by the app when it
  // gives the card's agent a pane (card.start), typed with `board set --assignee/--agent` or `a` on
  // the board, and kept when the card lands, so a Done card still says who did it (board-decision-12).
  assignee?: string;
  agent?: string;
  // The milestone the card is planned for, a free name, `v3/beta` a child of `v3` (milestones.ts), or
  // absent for an unplanned card.
  milestone?: string;
  // The card's comment trail, oldest first, or absent when nothing has been said. Absent rather than
  // an empty list, for the same reason createdAt is absent: a board written before this existed reads
  // as no comments, and writing it back does not grow a field it never had.
  comments?: CardComment[];
};
// `unlisted` is a column the board does not have, shown because a card names it: it is in progress, starts
// nothing, is never what the app looks for by name, and is gone with its last card (board-decision-22).
export type Column = { name: string; cards: Card[]; unlisted?: true } & ColumnMeaning;
// `problem` is why one of the board's own files, the columns or their settings, cannot be read: no
// column starts anything until it is mended.
export type Board = { columns: Column[]; problem?: string };

// Why nothing may start from this column: its own settings or a whole file of the board's needs mending,
// and what the column is cannot be told until then. Null for a sound one.
export function columnProblem(board: Board, index: number): string | null {
  return board.problem ?? ownProblem(board, index);
}

// Why this column's type cannot be told, which a pass or a fail to nowhere leaves plain.
export function typeProblem(board: Board, index: number): string | null {
  const column: Column | undefined = board.columns[index];
  return board.problem ?? column?.problem ?? null;
}

// The column's own mistake, as the board screen draws it in the column. One that sends a card to a
// column the board does not have is a mistake here, where the other columns are known.
export function ownProblem(board: Board, index: number): string | null {
  // Not `.at`: -1 is a column the board does not have, never its last one.
  const column: Column | undefined = board.columns[index];
  if (column === undefined) return null;
  if (column.problem !== undefined) return column.problem;
  const lost = COLUMN_TARGETS.filter((setting) => {
    const target = column[setting];
    return target !== undefined && listedColumn(board, target) === -1;
  });
  const sits = column.working === undefined ? undefined : board.columns[listedColumn(board, column.working)] as Column | undefined;
  const mistakes = [
    ...lost.map((setting) => `.${setting} names "${column[setting]}", which is not a column of this board`),
    // Its card would count as done, its worktree be let go and its pane closed, all with the agent at work.
    ...(sits !== undefined && isFinishedType(sits.type) ? [`.working names "${sits.name}", which is ${sits.type}, and a card at work is not`] : []),
    ...PULL_REQUEST_SETTINGS.flatMap((setting) => {
      const other = column[setting] && board.columns.find((each) => each !== column && each[setting]);
      return other ? [`.${setting} is on "${other.name}" too, and only one column can have it`] : [];
    }),
  ];
  return mistakes.length === 0 ? null : columnMistake(column.name, mistakes);
}

// Every column is made here, so its type always comes from its settings, or its name without any.
export function newColumn(name: string, cards: Card[], settings?: unknown): Column {
  return { name, ...columnMeaning(name, settings), cards };
}

// What the settings file has for the column once the board is written: its type at least.
export const writtenSettings = (column: Column): unknown => (column.settings === undefined ? { type: column.type } : column.settings);

// The board as a read finds it after a write, which gives every column of its own a type.
export function withWrittenSettings(board: Board): Board {
  return withColumns(board, board.columns.map((column) => (column.unlisted === true ? column : newColumn(column.name, column.cards, writtenSettings(column)))));
}

export function unlistedColumn(name: string, cards: Card[]): Column {
  return { name, type: 'in progress', cards, unlisted: true };
}

// Where the keyboard is. An empty column still selects row zero, so every operation has to cope with
// a selection pointing at a card that is not there.
export type Selection = { column: number; card: number };

// Every operation answers with both, because a card that moves takes the selection with it.
export type Change = { board: Board; selection: Selection };

// An empty column still selects row zero, so this is undefined as often as not. Everything that reads
// the selected card goes through here rather than spelling the two lookups out again.
export function cardAt(board: Board, selection: Selection): Card | undefined {
  return board.columns[selection.column]?.cards[selection.card];
}

// The two ways to reach a card by id, kept next to cardAt because they are its inverse: cardAt asks
// where, these ask who and where-is. A subtask names its parent by id and can sit in any column, so
// nothing that draws or opens one can assume it knows the column already.
export function cardById(board: Board, id: string): Card | undefined {
  return allCards(board).find((card) => card.id === id);
}

export function selectionOf(board: Board, id: string): Selection | null {
  for (const [column, entry] of board.columns.entries()) {
    const card = entry.cards.findIndex((candidate) => candidate.id === id);
    if (card !== -1) return { column, card };
  }
  return null;
}

// The column you move a card into to start it: the app makes a worktree, takes a pane you have not
// been typing in, and starts an agent there. Named rather than positioned, because an index moves the
// moment somebody adds a column and the name is what board.json actually carries.
export const SHIP_COLUMN = 'Ship';

// Where a card goes when the agent that was working it has opened a pull request and nothing has
// checked it yet. The one column on this board the app moves a card into by itself: everywhere else
// a column is somebody's decision, and here the decision was already made by the pull request
// existing. Named rather than positioned, for the reason SHIP_COLUMN is.
export const REVIEW_COLUMN = 'Review';

// Where work waits before anybody has chosen it. Todo is what has been picked; this is everything
// else, so Todo stays short enough to read. Leftmost, so `board add` with no column lands here.
export const BACKLOG_COLUMN = 'Backlog';

// What has been picked to work on next.
export const TODO_COLUMN = 'Todo';

// Where a card is while its agent works it. The app moves a card here when it hands it to an agent, and
// back here when its pull request closes unmerged (pull-request-column.ts).
export const DOING_COLUMN = 'Doing';

// Where a merged pull request sends its card (pull-request-column.ts). Whether a card is finished is
// its column's type, never this name.
export const DONE_COLUMN = 'Done';

export const CANCELLED_COLUMN = 'Cancelled';

// What every new board had once, and many have today. A board folder whose files name no column has these.
export const FORMER_COLUMNS = [BACKLOG_COLUMN, TODO_COLUMN, SHIP_COLUMN, DOING_COLUMN, REVIEW_COLUMN, DONE_COLUMN, CANCELLED_COLUMN];

// Types and nothing else, so no column of a new board has an instruction (board-decision-35).
const NEW_BOARD_COLUMNS: readonly (readonly [string, ColumnType])[] = [
  ['To do', 'not started'], [DOING_COLUMN, 'in progress'], [DONE_COLUMN, 'finished'], [CANCELLED_COLUMN, 'cancelled'],
];

export function emptyBoard(): Board {
  return { columns: NEW_BOARD_COLUMNS.map(([name, type]) => newColumn(name, [], { type })) };
}

// Operations copy rather than mutate so the caller can keep the previous board as its undo step.
function withColumns(board: Board, columns: Column[]): Board {
  return { ...board, columns };
}

function replaceColumn(board: Board, index: number, cards: Card[]): Board {
  return withColumns(board, board.columns.map((column, at) => (at === index ? { ...column, cards } : column)));
}

// A column by name, or -1. Case-insensitive, the same way create-task.js matches a --column: a board
// written by hand with "ship" is not a board the feature quietly refuses to work on, and `board move
// <id> done` is what anyone types.
export function columnNamed(board: Board, name: string): number {
  return board.columns.findIndex((column) => isColumnNamed(column.name, name));
}

// The match columnNamed makes, for a caller holding a column's name rather than the board.
export function isColumnNamed(columnName: string, name: string): boolean {
  return columnName.toLowerCase() === name.toLowerCase().trim();
}

// How `names` spells a name, so a name is one column whatever its case; as it came when none matches.
export function spelledIn(names: readonly string[], name: string): string {
  return names.includes(name) ? name : names.find((each) => isColumnNamed(each, name)) ?? name;
}

// The column the app itself looks for by name, or -1. Never an unlisted one: a card still in a Review
// somebody took off the board does not make it the place open pull requests go.
export function listedColumn(board: Board, name: string): number {
  return board.columns.findIndex((column) => column.unlisted !== true && isColumnNamed(column.name, name));
}

// The board's own columns, without those only a card names.
export function listedColumns(board: Board): Column[] {
  return board.columns.filter((column) => column.unlisted !== true);
}

// What the board's column of that name has an agent do, or undefined.
export function instructionOf(board: Board, name: string): string | undefined {
  const index = listedColumn(board, name);
  return index === -1 ? undefined : board.columns[index].instruction;
}

// The text to agree to before that column runs here, or undefined for one with no instruction.
export function textToAgreeOf(board: Board, name: string): string | undefined {
  const instruction = instructionOf(board, name);
  return instruction === undefined ? undefined : textToAgree({ ...board.columns[listedColumn(board, name)], instruction });
}

// Whether a column stands before the one at `target`. An unlisted one stands last and is past nothing.
export function isBefore(board: Board, index: number, target: number): boolean {
  return index < target || board.columns[index].unlisted === true;
}

export function shipColumnIndex(board: Board): number {
  return listedColumn(board, SHIP_COLUMN);
}

// Where a pull request sends its card on a board whose columns say nothing of pull requests.
const PULL_REQUEST_COLUMNS: Record<PullRequestSetting, string> = {
  pullRequestOpened: REVIEW_COLUMN, pullRequestMerged: DONE_COLUMN, pullRequestClosed: DOING_COLUMN,
};

// Whether any column says that pull requests bring cards to it: the names above are then not asked
// (board-decision-28).
export function hasPullRequestSettings(board: Board): boolean {
  return board.columns.some((column) => PULL_REQUEST_SETTINGS.some((setting) => column[setting]));
}

// The column a card goes to when its pull request does that, or -1 for none.
export function pullRequestColumnIndex(board: Board, setting: PullRequestSetting): number {
  return hasPullRequestSettings(board) ? board.columns.findIndex((column) => column[setting]) : listedColumn(board, PULL_REQUEST_COLUMNS[setting]);
}

// Whether the board's files leave open where a pull request sends its card: they cannot be read, two
// columns have one setting, or one is neither true nor false. Its cards then wait for the file to be mended,
// since a state moves its card once and going by the names meanwhile would spend it.
export function isPullRequestUnclear(board: Board): boolean {
  return board.problem !== undefined
    || PULL_REQUEST_SETTINGS.some((setting) => board.columns.filter((column) => column[setting]).length > 1)
    || board.columns.some((column) => hasUnclearPullRequest(column.settings));
}

// The column open pull requests go to: a card is in review when it is in this one.
export function reviewColumnIndex(board: Board): number {
  return pullRequestColumnIndex(board, 'pullRequestOpened');
}

// Whether a card in review gets the app's own review: only in a column named Review, and not once it has an
// instruction, which runs in its place (board-decision-23).
export function reviewsByName(board: Board): boolean {
  const review = board.columns[reviewColumnIndex(board)] as Column | undefined;
  return review !== undefined && isColumnNamed(review.name, REVIEW_COLUMN) && review.instruction === undefined;
}

// The cards in review that wait for somebody: with an instruction the column's run has them.
export function cardsInReview(board: Board | undefined): Card[] {
  const review = board?.columns[reviewColumnIndex(board)];
  return review === undefined || review.instruction !== undefined ? [] : review.cards;
}

// Where the next card to start is read from: the last not started column, or -1.
export function nextColumnIndex(board: Board): number {
  return board.columns.findLastIndex((column) => column.type === 'not started');
}

// The manager's board has nothing to ship from, so it has no Ship column to move a card into. Only an
// empty one goes: a Ship column somebody wrote into the file by hand with cards in it stays, because
// taking the column would take the cards with it.
export function withoutEmptyShipColumn(board: Board): Board {
  const ship = shipColumnIndex(board);
  if (ship === -1 || board.columns[ship].cards.length > 0) return board;
  return withColumns(board, board.columns.filter((_column, index) => index !== ship));
}

// An unlisted column goes with its last card. The same board when there is nothing to drop: board:write
// answers the screen only for a board that is not the one it sent.
export function withoutEmptyUnlisted(board: Board): Board {
  const columns = board.columns.filter((column) => column.unlisted !== true || column.cards.length > 0);
  return columns.length === board.columns.length ? board : withColumns(board, columns);
}

// Where a card nobody has placed belongs: Backlog, wherever it sits, else the first not started column,
// else the first.
export function backlogColumnIndex(board: Board): number {
  const backlog = listedColumn(board, BACKLOG_COLUMN);
  return backlog === -1 ? Math.max(board.columns.findIndex((column) => column.type === 'not started'), 0) : backlog;
}

// Where the delete key puts a card, or -1.
export function cancelledColumnIndex(board: Board): number {
  return board.columns.findIndex((column) => column.type === 'cancelled');
}

// Whether cards in this column have not been started. The subtask bar draws these as waiting rather
// than under way.
export function isWaitingColumn(board: Board, index: number): boolean {
  return board.columns[index]?.type === 'not started';
}

// Whether work on this column's cards is over: finished, or cancelled. The one rule the subtask bar,
// the manager's counts and its stalled panes all ask, so they cannot disagree about a column. Where the
// two differ, the type itself is asked.
export function isFinishedColumn(board: Board, index: number): boolean {
  return isFinishedType(board.columns[index]?.type);
}

export function isFinishedType(type: ColumnType | undefined): boolean {
  return type === 'finished' || type === 'cancelled';
}

// Trimmed here rather than by each caller, the same way setNotes holds the one rule about notes. The
// board's own box trims what you type before it commits and so does `board add`; a third writer that
// forgets would leave one card sitting a space in from every other card on the board, with nothing
// failing.
export function addCard(board: Board, selection: Selection, id: string, title: string): Change {
  const now = stamp();
  const cards = [...board.columns[selection.column].cards,
    { id, title: title.trim(), notes: '', priority: DEFAULT_PRIORITY, parent: null, createdAt: now, updatedAt: now }];
  return {
    board: replaceColumn(board, selection.column, cards),
    selection: { column: selection.column, card: cards.length - 1 },
  };
}

// What `n` does inside an open card. The child lands in the parent's column, at the bottom: a
// subtask starts wherever its parent is, and you move it from there like any other card.
export function addChildCard(board: Board, selection: Selection, id: string, title: string): Change {
  const parent = cardAt(board, selection);
  if (!parent) return { board, selection };
  const now = stamp();
  const cards = [...board.columns[selection.column].cards,
    { id, title: title.trim(), notes: '', priority: DEFAULT_PRIORITY, parent: parent.id, createdAt: now, updatedAt: now }];
  return {
    board: replaceColumn(board, selection.column, cards),
    selection: { column: selection.column, card: cards.length - 1 },
  };
}

function stamp(): string {
  return new Date().toISOString();
}

// Rename, notes and priority all change one field of the selected card and leave the selection where
// it is, so they are one operation with the field passed in.
//
// This is the one funnel every field change goes through, which is what makes `updatedAt` mean this
// card and not the board. The whole file is rewritten on every edit, so stamping at the write instead
// would mark all thirty cards with the moment you renamed one of them — the same as having no
// timestamps at all. Callers that hand back an unchanged board never reach here, so opening a title
// and closing it unchanged does not age the card either.
function editCard(board: Board, selection: Selection, fields: Partial<Card>): Change {
  const cards = board.columns[selection.column].cards;
  if (cards.length === 0) return { board, selection };
  const edited = { ...fields, updatedAt: stamp() };
  return {
    board: replaceColumn(board, selection.column, cards.map((card, at) => (at === selection.card ? { ...card, ...edited } : card))),
    selection,
  };
}

// Trimmed for the same reason addCard trims: the title a card carries is decided here, not by
// whoever happened to write it.
export function renameCard(board: Board, selection: Selection, title: string): Change {
  return editCard(board, selection, { title: title.trim() });
}

// Trimmed here rather than by each caller, the way branchFrom holds the one rule about a branch. The
// board's own box trims what you type before it commits; `board set <id> --notes "$(cat notes.txt)"`
// hands over the file's trailing newline, and without this the detail dialog opens on a blank last
// line for a card written from the command line and not for the same card written on the board.
export function setNotes(board: Board, selection: Selection, notes: string): Change {
  return editCard(board, selection, { notes: notes.trim() });
}

export function setBranch(board: Board, selection: Selection, branch: string | undefined): Change {
  return editCard(board, selection, { branch });
}

export function setPullRequest(board: Board, selection: Selection, pullRequest: number | undefined): Change {
  return editCard(board, selection, { pullRequest });
}

export function setAssignee(board: Board, selection: Selection, assignee: string | undefined): Change {
  return editCard(board, selection, { assignee });
}

export function setAgent(board: Board, selection: Selection, agent: string | undefined): Change {
  return editCard(board, selection, { agent });
}

// Every card named at once, so a milestone given to several marked cards is one undo step. A card
// already there keeps its updatedAt.
export function setMilestone(board: Board, ids: readonly string[], milestone: string | undefined, selection: Selection): Change {
  let next = board;
  for (const id of ids) {
    const at = selectionOf(next, id);
    if (at !== null && cardAt(next, at)?.milestone !== milestone) next = editCard(next, at, { milestone }).board;
  }
  return { board: next, selection };
}

// Who is working the card, as every screen and `board list` say it: `naeemba on terminal 3`, or the
// half that is known, or nothing.
export function assigneeLabel(card: Card): string | undefined {
  if (card.assignee !== undefined && card.agent !== undefined) return `${card.assignee} on ${card.agent}`;
  return card.assignee ?? card.agent;
}

// The branch, the pull request and who works the card, as `board list`, `board set` and the brief
// say them; the screen's flight line draws the assignee on its own line, so it reads flightParts.
export function workParts(card: Card): string[] {
  const label = assigneeLabel(card);
  return [...flightParts(card), ...(label === undefined ? [] : [label])];
}

// Whether two names are the same person: git user names are typed by hand on two machines, so case
// and spaces around them do not count.
export function samePerson(first: string, second: string): boolean {
  return first.trim().toLowerCase() === second.trim().toLowerCase();
}

// Whether another person's name is on the card. Unknown here (no user.name), nobody's is.
export function isOthersCard({ assignee }: Card, person: string | undefined): boolean {
  return assignee !== undefined && person !== undefined && !samePerson(assignee, person);
}

// What a card has to have to be a card. parseCard drops one written without it, blanking a title
// deletes the card, and the command line refuses to add one — three places that must agree, or the
// app draws a card the command line says cannot exist.
export function isTitle(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

// An empty box means the card has no branch, which is an ordinary state for a card — so both the
// board's own field and the command line clear it rather than refusing.
export function branchFrom(text: string): string | undefined {
  const trimmed = text.trim();
  return trimmed === '' ? undefined : trimmed;
}

// Appends. The trail is the one thing on a card that is never rewritten: `board set --notes` from an
// agent overwrites the description every time, and this is what that agent writes to instead.
//
// A blank body adds nothing, the same way a blank card is dropped — the callers that could type one
// ask isCommentBody first and say so.
export function addComment(board: Board, selection: Selection, body: string): Change {
  const card = cardAt(board, selection);
  if (!card || !isCommentBody(body)) return { board, selection };
  const comments = [...(card.comments ?? []), { at: stamp(), body: body.trim() }];
  return editCard(board, selection, { comments });
}

// What a comment has to have to be a comment. parseCard drops one written without it, the command
// line refuses to append one, and the board's own box commits nothing — three places that must agree,
// or the app draws a comment the command line says cannot exist.
export function isCommentBody(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

export function setPriority(board: Board, selection: Selection, priority: Priority): Change {
  return editCard(board, selection, { priority });
}

// What counts as a priority. parseCard asks it of whatever was in the file and the command line asks
// it of what was typed, so a level one of them accepts cannot be the one the other quietly drops.
export function isPriority(value: unknown): value is Priority {
  return PRIORITIES.some((priority) => priority === value);
}

// Said by every door that refuses a level isPriority does not know, so the board command and
// create-task cannot disagree on what to type instead.
export function noSuchPriority(level: string): string {
  return `not a priority: ${level}; one of ${PRIORITIES.join(', ')}`;
}

// What counts as a pull request number. parseCard asks it of whatever was in the file, and the board
// view asks it of what you typed before refusing and saying why — one condition, so a number the
// settings box accepts cannot be the one the file quietly drops.
export function isPullRequestNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

// How the branch and the pull request read on screen, in that order, and empty when the card carries
// neither. The card on the board and the card's window both ask here: two copies of `#${number}`
// is how one screen ends up saying "PR 14" about the card the other one calls "#14".
export function flightParts(card: Card): string[] {
  const parts: string[] = [];
  if (card.branch !== undefined) parts.push(card.branch);
  if (card.pullRequest !== undefined) parts.push(pullRequestLabel(card.pullRequest));
  return parts;
}

// The pull request half of the above on its own, for the manager's queue, which names a card by it.
export function pullRequestLabel(number: number): string {
  return `#${number}`;
}

// What a typed pull request means: a number, written with or without the `#`; undefined for an empty
// box, which clears it; or the refusal to show for anything else. Every door that takes typed text
// (the board's box, `board set --pull-request`, the MCP tool behind it) asks here, so the empty rule
// and the words of the refusal cannot differ between them.
export function pullRequestFrom(text: string): { pullRequest: number | undefined } | Refused {
  const trimmed = text.trim();
  if (trimmed === '') return { pullRequest: undefined };
  // Digits only, not Number(): it reads every JavaScript literal, so "0x10" would land on the card
  // as #16 with nothing on screen saying so.
  const digits = trimmed.replace(/^#/, '');
  const number = /^\d+$/.test(digits) ? Number(digits) : NaN;
  if (isPullRequestNumber(number)) return { pullRequest: number };
  return { refused: `"${trimmed}" is not a pull request number — write 14 or #14` };
}

// Cycles rather than sets, so one key reaches all four. Wraps from the bottom back to the top.
export function cyclePriority(board: Board, selection: Selection): Change {
  const card = cardAt(board, selection);
  if (!card) return { board, selection };
  const next = PRIORITIES[(PRIORITIES.indexOf(card.priority) + 1) % PRIORITIES.length];
  return setPriority(board, selection, next);
}

// Tab. The card above in the same column becomes this card's parent — there is no separate "pick a
// parent" step, because the card you want is nearly always the one you just typed above it.
//
// Four things hand back the same board, which is how a no-op stays out of the undo step: nothing
// selected, nothing above, the card above already being the parent, and an attachment that would
// make a ring. The ring case is the one that matters — a card that is its own ancestor makes
// descendantsOf recurse forever.
// `aboveRow` is the row of the card to attach to: the one directly above, unless a filter hides it
// and the card above on screen is further up.
export function attachToCardAbove(board: Board, selection: Selection, aboveRow = selection.card - 1): Change {
  const card = cardAt(board, selection);
  const above = board.columns[selection.column]?.cards[aboveRow];
  if (!card || !above) return { board, selection };
  if (above.id === card.parent) return { board, selection };
  if (attachmentRing(board, selection, aboveRow)) return { board, selection };
  return editCard(board, selection, { parent: above.id });
}

// The card above, when attaching to it would make a ring, and null when Tab would go through. The
// view prints a message about this one refusal and attachToCardAbove acts on it, so both ask here
// rather than each re-deriving the test: a message decided apart from the refusal drifts from it.
export function attachmentRing(board: Board, selection: Selection, aboveRow = selection.card - 1): Card | null {
  const card = cardAt(board, selection);
  const above = board.columns[selection.column]?.cards[aboveRow];
  if (!card || !above) return null;
  return isDescendantOf(board, above.id, card.id) ? above : null;
}

// Whether blanking this card's title would strand a family. commitTitle refuses on it and the view
// says why on it, for the same reason attachmentRing exists.
export function hasSubtasks(board: Board, selection: Selection): boolean {
  const card = cardAt(board, selection);
  return card !== undefined && childrenOf(board, card.id).length > 0;
}

// Shift+Tab. The card keeps its own children: they point at its id, and nothing about that changed.
export function detachCard(board: Board, selection: Selection): Change {
  const card = cardAt(board, selection);
  if (!card || card.parent === null) return { board, selection };
  return editCard(board, selection, { parent: null });
}

export function deleteCard(board: Board, selection: Selection): Change {
  const cards = board.columns[selection.column].cards;
  if (cards.length === 0) return { board, selection };
  const remaining = cards.filter((_card, at) => at !== selection.card);
  return {
    board: replaceColumn(board, selection.column, remaining),
    selection: { column: selection.column, card: clampIndex(selection.card, remaining.length - 1) },
  };
}

// What `d` does. The descendants are spread across every column, so this rebuilds the whole board
// rather than one column, and it is one Change so `u` brings the whole family back in one press.
export function deleteCardAndDescendants(board: Board, selection: Selection): Change {
  const card = cardAt(board, selection);
  if (!card) return { board, selection };
  const doomed = new Set([card.id, ...descendantsOf(board, card.id).map((entry) => entry.id)]);
  const columns = board.columns.map((column) => ({
    ...column,
    cards: column.cards.filter((entry) => !doomed.has(entry.id)),
  }));
  // Cards above the selected one can be descendants too, and those shift everything below them up.
  // Counting the survivors above is the only reading of "where the cursor was" that survives that.
  const survivorsAbove = board.columns[selection.column].cards
    .slice(0, selection.card)
    .filter((entry) => !doomed.has(entry.id)).length;
  const remaining = columns[selection.column].cards.length;
  return {
    board: withColumns(board, columns),
    selection: { column: selection.column, card: clampIndex(survivorsAbove, remaining - 1) },
  };
}

// A column is not a field of the card, but Todo to Doing is the change people most want a date for
// — "when did this start" and "when did it ship" are both this move. So it ages the card. Moving a
// card up and down within its column does not: that is reordering a list, not touching the work.
function relocateCard(board: Board, selection: Selection, card: Card, target: number, row: number): Change {
  const arriving = [...board.columns[target].cards];
  arriving.splice(row, 0, { ...card, updatedAt: stamp() });
  const leaving = board.columns[selection.column].cards.filter((_entry, at) => at !== selection.card);
  const columns = board.columns.map((column, at) => {
    if (at === selection.column) return { ...column, cards: leaving };
    if (at === target) return { ...column, cards: arriving };
    return column;
  });
  return { board: withColumns(board, columns), selection: { column: target, card: row } };
}

// The card named by its id, moved to a column — or null when there is nothing to do: no such card, no
// such column, or the card is already there. Null rather than the board unchanged, because every
// caller writes the answer to disk and an identical rewrite is a file whose mtime moved for nothing,
// which is a board redrawn under somebody's cursor. The selection goes with it and is dropped here:
// these are moves nobody is watching, made by the app rather than by a keystroke.
export function moveCardById(board: Board, cardId: string, target: number): Board | null {
  const at = selectionOf(board, cardId);
  if (!at) return null;
  // moveCardToColumn hands back the board it was given for every move that changes nothing — the card
  // already in that column, a target that is not a column at all. Asking it rather than listing those
  // cases again is what stops the two disagreeing about what "nothing to do" means.
  const moved = moveCardToColumn(board, at, target).board;
  return moved === board ? null : moved;
}

// Straight to a column, wherever the card is now. dropCard lands a card on the row a key or a drag
// names, which is not what a ship means: the worktree's board has the card wherever the last
// merge left it, and the ship has to put it in Ship in one go from any of them.
//
// It lands last in the column it arrives at rather than keeping its row, because the caller is not a
// cursor and has no row to keep.
export function moveCardToColumn(board: Board, selection: Selection, target: number): Change {
  const card = board.columns[selection.column]?.cards[selection.card];
  if (!card || target < 0 || target >= board.columns.length || target === selection.column) {
    return { board, selection };
  }
  return relocateCard(board, selection, card, target, board.columns[target].cards.length);
}

// Where a shipped card came from: its column, its row, and the order of that column as it stood
// before any card still out on a ship left it. The row alone is not enough: a second ship from the
// same column shifts every row under the first. The cards around it alone are not enough either: the
// second card leaves a column the first has already left, so it knows nothing about the first, and
// one of the two finish orders puts them back swapped.
//
// The column is its name, not its index: an unlisted column goes with its last card, and the index is
// then the next column's.
export type ShipHome = { column: string; card: number; id: string; order: string[] };

// Taken at the moment of the move, before the card leaves its column. `inFlight` is every ship not
// yet back; the ones from this column are put back into the order where they stood, so every card
// shipped from one column shares one picture of it.
export function shipHome(board: Board, selection: Selection, inFlight: ShipHome[] = []): ShipHome {
  const column = board.columns[selection.column]?.name ?? '';
  const cards = board.columns[selection.column]?.cards ?? [];
  const order = cards.map((entry) => entry.id);
  for (const away of inFlight) {
    if (away.column !== column || order.includes(away.id)) continue;
    order.splice(homeRow(order, away) ?? clampIndex(away.card, order.length), 0, away.id);
  }
  return { column, card: selection.card, id: cards[selection.card]?.id ?? '', order };
}

// The row card `id` goes to in a column holding `ids`, given the column `order` it stood in: after the
// nearest card above it in that order that is still there, else in front of the nearest one below it.
// Undefined when none of its old neighbours is left. board-merge.ts places a saved card with it too.
export function neighbourRow(ids: string[], order: readonly string[], id: string): number | undefined {
  const at = order.indexOf(id);
  for (let index = at - 1; index >= 0; index--) {
    const row = ids.indexOf(order[index]);
    if (row !== -1) return row + 1;
  }
  for (let index = at + 1; index < order.length; index++) {
    const row = ids.indexOf(order[index]);
    if (row !== -1) return row;
  }
  return undefined;
}

function homeRow(ids: string[], home: ShipHome): number | undefined {
  return neighbourRow(ids, home.order, home.id);
}

// A ship that worked, undone on main's board: the card goes back to where it was shipped from. A column on
// main says what has been merged, and the ship is recorded on the worktree's board.
//
// It goes back beside its old neighbours in the column's home order, so ships from one column come back
// in their own order whichever finishes first. Only when none of those neighbours is left does it fall
// back to the row number, clamped to the column as it is now.
//
// The card has a new date, and any edit made while the ship ran: with its old date, the git sync of a
// checkout it cannot move takes the card for one git put back, and leaves it in Ship on origin (editsBase).
//
// A column that went with the card is shown again, unlisted.
//
// Null when there is nothing to do: the card has gone, or is already back in its column because you
// put it there yourself while git ran.
export function returnFromShip(board: Board, home: ShipHome): Change | null {
  const at = selectionOf(board, home.id);
  const named = columnNamed(board, home.column);
  if (!at || at.column === named) return null;
  const into = named === -1 ? withColumns(board, [...board.columns, unlistedColumn(home.column, [])]) : board;
  const column = named === -1 ? board.columns.length : named;
  const current = board.columns[at.column].cards[at.card];
  const cards = into.columns[column].cards;
  const row = homeRow(cards.map((entry) => entry.id), home) ?? clampIndex(home.card, cards.length);
  return relocateCard(into, at, current, column, row);
}

// Where a pointer puts a card: a column, and a row in that column. A keystroke never needs to say the
// row — Shift+Arrow walks one step and the step is the answer — so this is the one move that takes it.
//
// `row` reads the column as it looks now, before the card has left it: it is the row the card will sit
// above, and `cards.length` means the end. Dragging a card downwards inside its own column therefore
// lands one row higher than the number says, because lifting the card out has already pulled
// everything below it up.
//
// A move inside one column does not stamp the card, and a move between two does — relocateCard says
// why, and this is the same rule Shift+Up and Shift+Right already follow.
export function dropCard(board: Board, selection: Selection, target: number, row: number): Change {
  const card = cardAt(board, selection);
  if (!card || target < 0 || target >= board.columns.length) return { board, selection };
  // The clamp is against a length rather than a last index, because a card can land after the last one.
  if (target !== selection.column) {
    return relocateCard(board, selection, card, target, clampIndex(row, board.columns[target].cards.length));
  }
  const remaining = board.columns[target].cards.filter((_entry, at) => at !== selection.card);
  const landing = clampIndex(row > selection.card ? row - 1 : row, remaining.length);
  // Let go of where it already was. The same board back, so the undo step and the file are left alone —
  // what every other no-op change in this file does.
  if (landing === selection.card) return { board, selection };
  remaining.splice(landing, 0, card);
  return { board: replaceColumn(board, target, remaining), selection: { column: target, card: landing } };
}

// Every card on the board, columns left to right and rows top to bottom. That order is what children
// are read in, so a subtask's place in the list is the place you already put it with Shift+Up.
export function allCards(board: Board): Card[] {
  return board.columns.flatMap((column) => column.cards);
}

export function childrenOf(board: Board, id: string): Card[] {
  return allCards(board).filter((card) => card.parent === id);
}

// Depth first, so a child is followed by its own children rather than by its next sibling. This is the
// order a card's family is deleted in and the order the detail dialog would show a deep tree in.
export function descendantsOf(board: Board, id: string): Card[] {
  return childrenOf(board, id).flatMap((child) => [child, ...descendantsOf(board, child.id)]);
}

// Asked before Tab attaches a card, because making a card the child of its own descendant is a ring,
// and a ring makes descendantsOf recurse until the stack runs out.
export function isDescendantOf(board: Board, id: string, ancestorId: string): boolean {
  return descendantsOf(board, ancestorId).some((card) => card.id === id);
}

// The column index of each child, in the order childrenOf reads them. The bar on a parent card is
// drawn from this: position, not column name, decides the colour.
export function childColumns(board: Board, id: string): number[] {
  return board.columns
    .flatMap((column, index) => column.cards.map((card) => ({ card, index })))
    .filter((entry) => entry.card.parent === id)
    .map((entry) => entry.index);
}
