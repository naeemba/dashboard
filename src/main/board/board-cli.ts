import {
  PRIORITIES,
  addCard,
  addComment,
  branchFrom,
  cardAt,
  backlogColumnIndex,
  columnNamed,
  isColumnNamed,
  listedColumn,
  isCommentBody,
  isFinishedColumn,
  isPriority,
  isTitle,
  moveCardToColumn,
  noSuchPriority,
  pullRequestFrom,
  selectionOf,
  setAgent,
  setAssignee,
  setBranch,
  setMilestone,
  setNotes,
  setPriority,
  setPullRequest,
  workParts,
  renameCard,
  type Board,
  type Card,
  type Selection,
} from '../../shared/board/board';
import { columnEntry } from '../../shared/board/column-entry';
import { inMilestone, milestoneFrom } from '../../shared/board/milestones';
import { readFlagList, readFlagMap } from '../command/flags';
import { USAGE } from './board-usage';
import { pullRequestLine } from './pull-request-column';
import { AND_LIST } from '../app/and-list';

// Every decision the command line makes. The board it is handed and the board it answers with are
// the app's own, through the app's own operations in board.ts — a card added here carries the same
// fields, ages the same way and lands in the same place as one added with `n` on the board.
//
// Nothing here reads a file or prints. That is board-cli-entry.ts, which is the whole of the
// program outside this file and has no decision in it.

// null rather than the board when nothing changed: the entry writes only when there is something to
// write, so `move` to the column a card is already in leaves the file's bytes and its mtime alone —
// and the watcher in main stays quiet instead of redrawing every board for a command that did nothing.
export type CommandResult =
  | { ok: true; output: string; board: Board | null }
  | { ok: false; message: string };

// The board verbs the app answers, over the session socket, as [BOARD_REQUEST, verb, folder, ...words]:
// each is an action in main (src/main/actions/), which writes the move and starts what it means.
// Every other verb is a file edit made here, and starts nothing.
export const BOARD_REQUEST = 'board';
export const APP_VERBS: readonly string[] = ['move', 'ship', 'review', 'result'];
// What a move made here asks the app first (actions/card/held.ts). No word of the command.
export const HELD_VERB = 'held';

// Whether the command asks the app or edits the files itself. ship, review and result are the app's alone; a
// move only when entering its column can start something (column-entry.ts), so a move into Doing or
// Done stays a file edit that works with the app closed, over SSH, or against an older running app.
// A column with an instruction starts its run whoever moves the card (board-decision-23), so `runs`, which
// says whether the project's own board has one there, is asked wherever the command ran.
// On a worktree's board, or a checkout's run from one of its worktrees (onProjectBoard false), any other
// move is a file edit and asks the app nothing: the app has no ship or review to start for the
// agent's working copy, and asking it anyway answered a worker's move into Review with exit 1 after
// the move was written.
export function asksApp(commandArguments: readonly string[], projectBoard: boolean, runs: (column: string) => boolean = () => false): boolean {
  const [verb, , column] = commandArguments;
  if (verb === undefined || !APP_VERBS.includes(verb)) return false;
  if (verb !== 'move' || column === undefined) return true;
  return columnEntry({ column: { name: column }, source: 'command', autoLoop: true, projectBoard }) !== 'nothing' || runs(column);
}

// Why a board with a card file that does not parse is not written. Both writers refuse it: the command
// here and card.move in the app.
export function brokenFilesRefusal(brokenFiles: readonly string[]): string {
  return `board files do not parse, nothing was written; fix them first: ${brokenFiles.join(', ')}`;
}

// A flag repeated takes its last value.
function readFlags(
  flagArguments: readonly string[],
  allowed: readonly string[],
  switches: readonly string[] = [],
): { flags: Map<string, string> } | { message: string } {
  const read = readFlagList(flagArguments, allowed, switches);
  return 'message' in read ? read : { flags: new Map(read.flags) };
}

function noSuchColumn(board: Board, name: string): string {
  return `no column called ${name}; this board has ${board.columns.filter((column) => column.unlisted !== true).map((column) => column.name).join(', ')}`;
}

// What `set` takes, which board-cli.test.ts holds against its usage line, as mcp-tools.test.ts holds
// that line against the board_set tool: a flag added here reaches the usage and the tool or a test fails.
export const SET_FLAGS: readonly string[] = ['title', 'branch', 'pull-request', 'assignee', 'agent', 'priority', 'notes', 'milestone'];

// The fields `add` and `set` share. Each is applied through the same function the board's own keys
// call, so `updatedAt` moves here exactly as it moves there.
function withFields(board: Board, selection: Selection, flags: Map<string, string>): { board: Board } | { message: string } {
  let next = board;
  const priority = flags.get('priority');
  if (priority !== undefined) {
    if (!isPriority(priority)) return { message: noSuchPriority(priority) };
    next = setPriority(next, selection, priority).board;
  }
  const branch = flags.get('branch');
  if (branch !== undefined) next = setBranch(next, selection, branchFrom(branch)).board;
  const pullRequest = flags.get('pull-request');
  if (pullRequest !== undefined) {
    const read = pullRequestFrom(pullRequest);
    if ('refused' in read) return { message: read.refused };
    next = setPullRequest(next, selection, read.pullRequest).board;
  }
  // Text as it is typed, and the branch's rule: an empty one clears it.
  const assignee = flags.get('assignee');
  if (assignee !== undefined) next = setAssignee(next, selection, branchFrom(assignee)).board;
  const agent = flags.get('agent');
  if (agent !== undefined) next = setAgent(next, selection, branchFrom(agent)).board;
  const notes = flags.get('notes');
  if (notes !== undefined) next = setNotes(next, selection, notes).board;
  const milestone = flags.get('milestone');
  if (milestone !== undefined) {
    const read = milestoneFrom(milestone);
    if ('refused' in read) return { message: read.refused };
    next = setMilestone(next, [cardAt(next, selection)!.id], read.milestone, selection).board;
  }
  return { board: next };
}

// Where every card an id names is: the card whose id it is, or else each card whose id starts with it,
// so the first eight characters of an id are enough to type.
function cardsNamed(board: Board, id: string): Selection[] {
  const exact = selectionOf(board, id);
  if (exact !== null) return [exact];
  if (id === '') return [];
  return board.columns.flatMap((column, columnIndex) =>
    column.cards.flatMap((card, cardIndex) => (card.id.startsWith(id) ? [{ column: columnIndex, card: cardIndex }] : [])));
}

// A prefix more than one card's id starts with is refused, naming them: picking one would move or
// comment on a card nobody chose.
function ambiguousId(board: Board, id: string, matches: readonly Selection[]): string {
  const named = matches.map((at) => cardAt(board, at)!).map((card) => `${card.id}  ${card.title}`);
  return `${id} starts more than one card's id:\n${named.join('\n')}`;
}

export function findCard(board: Board, id: string): Selection | { message: string } {
  const matches = cardsNamed(board, id);
  if (matches.length === 1) return matches[0];
  return { message: matches.length === 0 ? `no card with id ${id}` : ambiguousId(board, id, matches) };
}

// The whole id of the card a prefix names on this board, the id as typed when it names none (the
// caller's own lookup then refuses it in its own words), or a refusal naming every card it starts.
// The app's actions run it on the project's board through wholeCardIds, so a short id from any door
// is the card before a refusal is chosen: a review of `6ad9d4f4` was told the card had no worktree.
export function wholeId(board: Board, id: string): string | { message: string } {
  const matches = cardsNamed(board, id);
  if (matches.length > 1) return { message: ambiguousId(board, id, matches) };
  return matches.length === 0 ? id : cardAt(board, matches[0])!.id;
}

// The whole id of the card a move put into a finished or cancelled column, whose worker the app is
// then asked to release (`pane landed --card`, workers-decision-1), or null: another verb, or a move
// that changed nothing.
export function finishedByMove(commandArguments: readonly string[], result: CommandResult): string | null {
  const [verb, id] = commandArguments;
  if (verb !== 'move' || id === undefined || !result.ok || result.board === null) return null;
  const at = findCard(result.board, id);
  return 'column' in at && isFinishedColumn(result.board, at.column) ? cardAt(result.board, at)?.id ?? null : null;
}

// The move's own answer with what \`pane landed\` printed after it, a line only when it printed one.
export function withLandedLine(result: CommandResult, line: string): CommandResult {
  return line === '' || !result.ok ? result : { ...result, output: `${result.output}\n${line}` };
}

// How much a card has to read, or nothing when it has no trail. `list` carries it beside the branch
// and the pull request for the same reason the card front in the app does: without it, finding which
// cards have anything to read means running `show` on every one of them.
function commentCount(card: Card): string {
  const trail = card.comments?.length ?? 0;
  return trail === 0 ? '' : `${trail} ${trail === 1 ? 'comment' : 'comments'}`;
}

// Which columns `list` prints: one named with --column, every one with --all, and otherwise every one
// but the finished and cancelled. Those hold most of an old board — 283 of 313 lines on this project's —
// and are the cards nobody listing the board is looking for.
// `hidden` is how many cards that left out, counted only when it was the default that did.
function listedColumns(board: Board, flags: Map<string, string>): { columns: number[]; hidden: number } | { message: string } {
  const name = flags.get('column');
  if (name !== undefined) {
    const column = columnNamed(board, name);
    return column === -1 ? { message: noSuchColumn(board, name) } : { columns: [column], hidden: 0 };
  }
  const every = board.columns.map((_, index) => index);
  if (flags.has('all')) return { columns: every, hidden: 0 };
  const columns = every.filter((index) => !isFinishedColumn(board, index));
  const shown = columns.reduce((sum, index) => sum + board.columns[index].cards.length, 0);
  return { columns, hidden: board.columns.reduce((sum, column) => sum + column.cards.length, 0) - shown };
}

// The board with only the cards of the milestone --milestone names, a parent's children among them;
// the whole board without one.
function listedMilestone(board: Board, flags: Map<string, string>): { board: Board } | { message: string } {
  const typed = flags.get('milestone');
  if (typed === undefined) return { board };
  const name = milestoneFrom(typed);
  if ('refused' in name) return { message: name.refused };
  if (name.milestone === undefined) return { message: '--milestone needs a name' };
  const view = { kind: 'named', name: name.milestone } as const;
  return { board: { ...board, columns: board.columns.map((column) => ({ ...column, cards: column.cards.filter((card) => inMilestone(card, view)) })) } };
}

// A card's milestone, then its branch, pull request and who works it.
function cardParts(card: Card): string[] {
  return [...(card.milestone === undefined ? [] : [card.milestone]), ...workParts(card)];
}

// The title and, in brackets, its branch, pull request and trail's length: the end of `list`'s line.
function titleWithParts(card: Card): string {
  const count = commentCount(card);
  const parts = [...cardParts(card), ...(count === '' ? [] : [count])];
  return card.title + (parts.length === 0 ? '' : `  (${parts.join(' · ')})`);
}

function finishedNames(board: Board): string {
  return AND_LIST.format(board.columns.filter((_column, index) => isFinishedColumn(board, index)).map((column) => column.name));
}

// One line per card in the columns asked for, left to right and top to bottom — the order the board
// draws them in, so reading this and reading the screen give the same answer about what is where.
// With the finished columns left out, a last line says how many cards that hid and how to see them.
export function formatList(board: Board, columns: readonly number[] = board.columns.map((_, index) => index), hidden = 0): string {
  const cards = columns.flatMap((index) => board.columns[index].cards.map((card) => ({ column: board.columns[index].name, card })));
  const footer = hidden === 0 ? [] : [`${hidden} ${hidden === 1 ? 'card' : 'cards'} in ${finishedNames(board)} not shown; board list --all shows them, --column <name> one column`];
  if (cards.length === 0) return ['No cards.', ...footer].join('\n');
  const columnWidth = Math.max(...cards.map((row) => row.column.length));
  const priorityWidth = Math.max(...PRIORITIES.map((priority) => priority.length));
  return [
    ...cards.map(({ column, card }) => [column.padEnd(columnWidth), card.priority.padEnd(priorityWidth), card.id, titleWithParts(card)].join('  ')),
    ...footer,
  ].join('\n');
}

// One card in full: the line `list` prints for it, then its description, then its subtasks, then its
// trail oldest first. The trail is the half you cannot get from `list` — a line per card has nowhere
// to put it — and reading it back is what stops the same finding being written twice. The subtasks
// are here because `list` prints no parent: a worker told to read them had nothing to find them by.
//
// The body is indented two spaces so that only a separator ever sits hard against the left margin: a
// comment recording a diff hunk starts its line `--- a/src/board.ts`, and unindented it would read
// back as another entry, dated `a/src/board.ts`.
function formatCard(board: Board, column: string, card: Card): string {
  const flight = cardParts(card);
  const subtasks = board.columns.flatMap(({ name, cards }) => cards
    .filter((child) => child.parent === card.id)
    .map((child) => `  ${[name, child.id, child.title].join('  ')}`));
  return [
    [column, card.priority, card.id, card.title].join('  '),
    ...(flight.length === 0 ? [] : [flight.join(' · ')]),
    ...(card.notes === '' ? [] : ['', card.notes]),
    ...(subtasks.length === 0 ? [] : ['', 'Subtasks', ...subtasks]),
    ...(card.comments ?? []).flatMap((comment, at) => [
      '',
      `--- #${at + 1} · ${comment.at ?? 'no date'}`,
      comment.body.split('\n').map((line) => (line === '' ? '' : `  ${line}`)).join('\n'),
    ]),
  ].join('\n');
}

// One card in a few lines, for `show --brief`: its `list` line and the head of its description. Six
// cards shown in full came to 28KB, most of it trails main had no use for to pick what to ship.
const BRIEF_NOTES_LINES = 3;
function formatBrief(column: string, card: Card): string {
  const notes = card.notes.split('\n').filter((line) => line.trim() !== '');
  return [
    [column, card.priority, card.id, titleWithParts(card)].join('  '),
    ...notes.slice(0, BRIEF_NOTES_LINES).map((line) => `  ${line}`),
    ...(notes.length > BRIEF_NOTES_LINES ? ['  ...'] : []),
  ].join('\n');
}

const isHelp = (word: string) => word === '--help' || word === '-h';

// A command's own lines of USAGE, for `board <command> --help`, or null when the words ask no such
// help. Answered before anything reads the board or asks the app: `board add --help` was refused as a
// title that is a flag, and `board ship <id> --help` would have asked the app to ship.
export function commandHelp(commandArguments: readonly string[]): string | null {
  const [command, ...rest] = commandArguments;
  if (command === undefined || !rest.some(isHelp)) return null;
  const lines = USAGE.split('\n').filter((line) => line === `  board ${command}` || line.startsWith(`  board ${command} `));
  return lines.length === 0 ? null : [...lines, '', 'board --help says the rest'].join('\n');
}

// Exported so create-task refuses the same titles before it makes a worktree to run `add` in.
export const TITLE_BEFORE_FLAGS = 'add needs a title before its flags';
export function isFlagWhereTitleGoes(title: string): boolean {
  return title.startsWith('-');
}

export function runBoardCommand(
  board: Board,
  commandArguments: readonly string[],
  makeId: () => string = () => crypto.randomUUID(),
): CommandResult {
  const [command, ...rest] = commandArguments;
  if (command === undefined || isHelp(command)) {
    return { ok: true, output: USAGE, board: null };
  }

  if (command === 'list') {
    const read = readFlags(rest, ['column', 'milestone'], ['all']);
    if ('message' in read) return { ok: false, message: read.message };
    const milestone = listedMilestone(board, read.flags);
    if ('message' in milestone) return { ok: false, message: milestone.message };
    const listed = listedColumns(milestone.board, read.flags);
    if ('message' in listed) return { ok: false, message: listed.message };
    return { ok: true, output: formatList(milestone.board, listed.columns, listed.hidden), board: null };
  }

  if (command === 'add') {
    const [title, ...flagArgs] = rest;
    // A flag where the title should be is a typo, not a title. Without this `board add --column Doing`
    // writes a card called `--column` into a file the team commits, and answers as if you had meant it.
    // One dash counts: the only title this refuses that `--` would not is one starting with a dash,
    // which nobody writes.
    if (title !== undefined && isFlagWhereTitleGoes(title)) return { ok: false, message: TITLE_BEFORE_FLAGS };
    // The same rule parseCard holds a hand-written card to: a card with no title is not a card, and
    // one written here would be dropped the next time the app read the file.
    if (!isTitle(title)) return { ok: false, message: 'add needs a title' };
    const read = readFlags(flagArgs, ['column', 'priority', 'notes', 'milestone']);
    if ('message' in read) return { ok: false, message: read.message };
    const columnName = read.flags.get('column');
    const column = columnName === undefined ? backlogColumnIndex(board) : listedColumn(board, columnName);
    if (columnName !== undefined && column === -1) return { ok: false, message: noSuchColumn(board, columnName) };
    const id = makeId();
    const added = addCard(board, { column, card: 0 }, id, title);
    const fields = withFields(added.board, added.selection, read.flags);
    if ('message' in fields) return { ok: false, message: fields.message };
    // Read back rather than echoed: addCard decides what title the card ends up with, so the line
    // printed here cannot say one thing while the file holds another.
    const card = fields.board.columns[added.selection.column].cards[added.selection.card];
    return { ok: true, output: `${id}  ${board.columns[column].name}  ${card.title}`, board: fields.board };
  }

  if (command === 'move') {
    const [id, columnName, ...extra] = rest;
    if (id === undefined || columnName === undefined) return { ok: false, message: 'move needs a card id and a column' };
    if (extra.length > 0) return { ok: false, message: 'move takes nothing after the column' };
    const selection = findCard(board, id);
    if ('message' in selection) return { ok: false, message: selection.message };
    // A column off the board takes no new card from a command (board-decision-22). One already there stays:
    // the screen writes its move before it asks for this one.
    const there = isColumnNamed(board.columns[selection.column].name, columnName);
    const column = there ? selection.column : listedColumn(board, columnName);
    if (column === -1) return { ok: false, message: noSuchColumn(board, columnName) };
    // findCard just found it, so it is there.
    const title = board.columns[selection.column].cards[selection.card].title;
    const moved = moveCardToColumn(board, selection, column);
    // moveCardToColumn hands back the board it was given when the card is already there. Saying so
    // and writing nothing beats a silent success that touches the file.
    if (moved.board === board) return { ok: true, output: `${title} is already in ${board.columns[column].name}`, board: null };
    return { ok: true, output: `${title}  →  ${board.columns[column].name}`, board: moved.board };
  }

  if (command === 'set') {
    const [id, ...flagArgs] = rest;
    if (id === undefined) return { ok: false, message: 'set needs a card id' };
    const selection = findCard(board, id);
    if ('message' in selection) return { ok: false, message: selection.message };
    const read = readFlags(flagArgs, SET_FLAGS);
    if ('message' in read) return { ok: false, message: read.message };
    if (read.flags.size === 0) return { ok: false, message: 'set needs something to set' };
    // Through renameCard, the board's own title box's function, so a title set here is trimmed the
    // same. A blank one is refused rather than deleting the card the way blanking the box does: a typo
    // in a script is not how a card should go.
    const title = read.flags.get('title');
    if (title !== undefined && !isTitle(title)) return { ok: false, message: '--title needs a title' };
    const renamed = title === undefined ? board : renameCard(board, selection, title).board;
    const fields = withFields(renamed, selection, read.flags);
    if ('message' in fields) return { ok: false, message: fields.message };
    // Still where findCard found it: every field change edits the card in place.
    const card = fields.board.columns[selection.column].cards[selection.card];
    return {
      ok: true,
      output: [card.title, card.priority, ...cardParts(card)].join('  ·  '),
      board: fields.board,
    };
  }

  if (command === 'show') {
    const read = readFlagMap(rest, [], ['brief']);
    if ('message' in read) return { ok: false, message: read.message };
    const brief = read.flags.has('brief');
    const ids = read.positional;
    if (ids.length === 0) return { ok: false, message: 'show needs a card id' };
    const shown: string[] = [];
    for (const id of ids) {
      const selection = findCard(board, id);
      if ('message' in selection) return { ok: false, message: selection.message };
      const column = board.columns[selection.column];
      const card = column.cards[selection.card];
      shown.push(brief ? formatBrief(column.name, card) : formatCard(board, column.name, card));
    }
    return { ok: true, output: shown.join(brief ? '\n' : '\n\n'), board: null };
  }

  if (command === 'comment') {
    const [id, body, ...extra] = rest;
    if (id === undefined || body === undefined) return { ok: false, message: 'comment needs a card id and something to say' };
    if (extra.length > 0) return { ok: false, message: 'comment takes one piece of text; quote it' };
    const selection = findCard(board, id);
    if ('message' in selection) return { ok: false, message: selection.message };
    // The same rule the board's own box and parseCard hold a comment to. Without a word here `board
    // comment <id> ""` would answer as a success and append nothing.
    if (!isCommentBody(body)) return { ok: false, message: 'comment needs something to say' };
    // Trimmed as addComment writes it.
    const line = pullRequestLine(body.trim());
    if (line !== undefined) {
      return { ok: false, message: `a comment cannot start with "Pull request #${line.pullRequest}" and what became of it: the app writes that line itself, and moves the card and ends its run by it. Start with other words, as in "Note: pull request #${line.pullRequest} ..."` };
    }
    const commented = addComment(board, selection, body);
    const card = commented.board.columns[selection.column].cards[selection.card];
    return { ok: true, output: `${card.title}  ·  ${commentCount(card)}`, board: commented.board };
  }

  return { ok: false, message: `no such command: ${command}\n\n${USAGE}` };
}

// Run twice when there is something to write: once on the board the caller opened, and again on the
// board as it stands a moment before the write. The app saves the whole file on every keystroke, so
// the board read at startup can be tens of milliseconds stale by the time the write goes out — and
// writing the whole file back from it puts the board from before that keystroke over the top of it.
// What that costs: somebody types a comment on a card and presses Escape while this is running, the
// write lands after them, and their line is gone off the screen they just typed it on.
//
// ponytail: read-then-write, so a save landing inside the last microseconds still wins. A lock is the
// next rung, when two writers are common enough to hit that window.
export function runBoardCommandOnLatest(
  board: Board,
  commandArguments: readonly string[],
  readAgain: () => Board,
  makeId?: () => string,
): CommandResult {
  const opened = runBoardCommand(board, commandArguments, makeId);
  if (!opened.ok || opened.board === null) return opened;
  return runBoardCommand(readAgain(), commandArguments, makeId);
}

// Whether a command reads the board at all, and so is worth a fetch of origin's: help is not.
export function readsBoard(commandArguments: readonly string[]): boolean {
  const [command] = commandArguments;
  return command !== undefined && !isHelp(command);
}

// What the board command prints when isManagerHomeDirectory says the command was run from $HOME
// itself. Home is the manager's own folder, not a project — see projectRoot's comment in
// board-store.ts — so the message says why the command wrote nothing instead of seeding a board
// there.
export function homeDirectoryRefusal(): string {
  return 'the home directory is the manager\'s own folder — cd into a project first';
}
