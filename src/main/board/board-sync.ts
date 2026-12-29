import { unlistedColumn, type Board, type Column } from '../../shared/board/board';
import { cardsById, insertInOrder, same, sameBoard } from '../../shared/board/board-merge';
import { isPushRefusal } from '../door/pushed-refs';
import { blockingChanges } from '../ship/ship';
import { namedFiles } from '../../shared/ship/named-files';
import { cardMoves, moveText } from './card-moves';

// Every decision the board's git sync makes. board-sync-git.ts runs the git and touches the files and
// has no decision in it; docs/board/README.md says what the sync is for (board-decision-5).

// A sync that lost a race or its connection is fetched and tried again, up to this many tries in all
// (retryAfter). Two writers landing in the same second is the race; a third try failing as well is
// something else, and the sync gives up with the reason.
export const SYNC_ATTEMPTS = 3;

// Whether a refused push lost a race to another writer, which a fresh fetch fixes: git's own words
// for the remote moving under it, before the push (fetch first, non-fast-forward) or during it
// (incorrect old value provided on git 2.51 and later; older receive-pack says "failed to update ref"
// and prints the lock error "is at <sha> but expected <sha>"). A protected branch, a declined hook or
// a missing right is not.
export function lostRace(gitMessage: string): boolean {
  return /\((fetch first|non-fast-forward|incorrect old value provided)\)|is at [0-9a-f]+ but expected [0-9a-f]+/.test(gitMessage);
}

// Long enough for a slow network, short enough that a `board move` on a train answers in seconds.
export const FETCH_TIMEOUT = 10_000;
export const PUSH_TIMEOUT = 30_000;

// Whether git lost its connection to origin part way, in ssh's words or curl's: on 2026-11-17, 2 of
// about 8 board writes from one checkout failed with `Connection closed by <host> port 22` and went
// through when run again by hand. Not a missing repository, a refused key or an unknown host, which
// fail the same way every time, nor a fetch that ran out of time: offline on a train, three of those
// is half a minute before the command answers.
export function droppedConnection(gitMessage: string): boolean {
  return !isPushRefusal(gitMessage) && /Connection (closed|reset)|early EOF|unexpected disconnect|kex_exchange_identification/i.test(gitMessage);
}

// Whether a push was killed on PUSH_TIMEOUT, in gitFailure's words. Unlike a fetch that ran out of
// time, it is a dropped connection: origin may have updated the branch and only the answer was lost
// (a link that stalls after the ref moved, a slow hook on origin).
export function stoppedPush(gitMessage: string): boolean {
  return /^stopped after \d+ seconds$/.test(gitMessage);
}

export const RETRY_PAUSE = 1_000;

// Why a sync gave up when its last push dropped its connection or was stopped on its timeout. The push
// may have landed, so the change is checked for on origin before it is made again: a `comment` or an
// `add` run twice is two.
const MAY_HAVE_LANDED = 'may have landed before git lost track of it';
export function droppedPushReason(target: string, gitMessage: string): string {
  return `the push to ${target} ${MAY_HAVE_LANDED} (${gitMessage})`;
}

// Whether a reason droppedPushReason worded: the change is looked for before it is made again.
export function mayHaveLanded(reason: string): boolean {
  return reason.includes(MAY_HAVE_LANDED);
}

// How long to wait before the sync is fetched and tried again after git failed with `gitMessage`, or
// null when it is not: a lost race at once, since origin has already moved; a dropped connection a
// pause later, on the fetch or the push, and a push stopped on its timeout. Such a push may have
// landed: when the fresh fetch holds a commit pushed, the sync is done and the edit is not run again.
export function retryAfter(attempt: number, gitMessage: string, pushing: boolean): number | null {
  if (attempt >= SYNC_ATTEMPTS) return null;
  if (pushing && lostRace(gitMessage)) return 0;
  return droppedConnection(gitMessage) || (pushing && stoppedPush(gitMessage)) ? RETRY_PAUSE : null;
}

// What a project's checkout is, as git says it, when the sync is done: the branch it stands on (null
// when detached), whether HEAD is the commit the sync left origin's default branch at, whether HEAD is
// an ancestor of it, and `git status --porcelain`.
export type CheckoutState = {
  branch: string | null;
  defaultBranch: string;
  current: boolean;
  behind: boolean;
  porcelain: string;
};

// What becomes of the checkout. `current` it already is; `fast-forward` it is moved there, its own board
// edits laid back over the top; `stay` it is left as it is, and why. Only the board's files and the
// folder they sit in may be changed for the move: any other tracked file changed is somebody's work,
// and a fast-forward that touches it is one nobody asked for.
//
// An untracked file is not in the way (blockingChanges says why). Counting it once left a checkout with
// an untracked `.claude/` behind on every board write, and the next `git pull` refused over the card's file.
export type CheckoutStep = 'current' | 'fast-forward' | { stay: string };

export function checkoutStep(state: CheckoutState): CheckoutStep {
  if (state.branch !== state.defaultBranch) return { stay: `it is not on ${state.defaultBranch}` };
  if (state.current) return 'current';
  if (!state.behind) return { stay: `it has commits ${state.defaultBranch} on origin does not` };
  const dirty = blockingChanges(state.porcelain);
  if (dirty.length > 0) return { stay: `it has changes outside .dashboard/ (${namedFiles(dirty)})` };
  return 'fast-forward';
}

// Whether the checkout's own uncommitted board goes into what is pushed: only on the default branch,
// where it is an edit of that branch's board. On another branch it is that branch's board, and pushing
// it would put a feature's board over main's.
export function publishesCheckout(branch: string | null, defaultBranch: string): boolean {
  return branch === defaultBranch;
}

// The board a checkout's edits are measured from: the one it last published (published-board.ts), or the
// one at its HEAD when there is none. HEAD alone is not enough in a checkout that cannot be moved: a card
// taken to Review and back to Doing is as HEAD has it, and reads as never moved.
//
// Except for a card or a column whose published change is gone and which is as HEAD has it, a card's date
// included: `git stash` or `git checkout .` did that, not a person, whose every change to a card has a new
// date. It is measured from how it is now, so nothing is replayed of it. Measured from what was published,
// the changes made here since HEAD would be undone on origin.
//
// ponytail: some of what a person does looks the same as git's doing, and is not replayed: a card or column
// added and then taken off again, a column's settings put back, a column taken off and then put back. The
// order of cards in a column has no date, so git putting the old order back is replayed. And a card edited
// after git put it back and before a sync is no longer as HEAD has it, so its old column is replayed too.
// A record of the changes made here when one of these is met.
export function editsBase(atHead: Board, published: Board | null, local: Board): Board {
  if (published === null) return atHead;
  const cards = putBack(cardsById(atHead), cardsById(published), cardsById(local));
  const names = putBack(settingsByName(atHead), settingsByName(published), settingsByName(local));
  if (cards.size === 0 && names.size === 0) return published;
  const listed = listedColumns(local);
  const columns = published.columns.map((column) => {
    const kept = column.cards.filter((card) => !cards.has(card.id));
    if (!names.has(column.name)) return { ...column, cards: kept };
    const here = listed.find((each) => each.name === column.name);
    return here === undefined ? unlistedColumn(column.name, kept) : { ...here, cards: kept };
  });
  for (const column of listed) {
    if (names.has(column.name) && !columns.some((each) => each.name === column.name)) columns.push({ ...column, cards: [] });
  }
  for (const column of local.columns) {
    const order = column.cards.map((card) => card.id);
    for (const card of column.cards) if (cards.has(card.id)) insertInOrder(columns, column.name, card, order);
  }
  return { ...published, columns };
}

// The keys whose value was published as something other than HEAD's and is HEAD's again, or absent again.
function putBack(atHead: ReadonlyMap<string, unknown>, published: ReadonlyMap<string, unknown>, local: ReadonlyMap<string, unknown>): Set<string> {
  return new Set([...atHead.keys(), ...published.keys()]
    .filter((key) => !same(published.get(key), atHead.get(key)) && same(local.get(key), atHead.get(key))));
}

function listedColumns(board: Board): Column[] {
  return board.columns.filter((column) => column.unlisted !== true);
}

// A column without settings has the type its name says, which the app's next save writes down: no change.
function settingsByName(board: Board): Map<string, unknown> {
  return new Map(listedColumns(board).map(({ name, settings, type }) => [name, settings === undefined ? { type } : settings]));
}

// Why a board is not published: a file in `where` (the project's checkout, or origin's branch) that
// does not parse, in place or set aside as `.broken`, is a card missing from what was read, and
// publishing that is publishing its deletion. The `board` command refuses the same files
// (brokenFilesRefusal).
export function damagedBoardRefusal(where: string, files: readonly string[]): string {
  return `${where} has board files that do not parse (${files.join(', ')}); fix them there first`;
}

// The commit's message: the moves when there are any, as the log says them, otherwise the cards whose
// files changed, otherwise the explanation files the commit rewrote (`reseeded`). Plain, so
// `git log .dashboard` reads as the board's history.
export function syncCommitMessage(before: Board, after: Board, reseeded = false): string {
  if (reseeded && sameBoard(before, after)) return 'board: rewrite the .dashboard docs to the current text';
  const moves = cardMoves(before, after);
  if (moves.length > 0) return `board: ${moves.map(moveText).join('; ')}`;
  const was = new Map(before.columns.flatMap((column) => column.cards.map((card) => [card.id, card] as const)));
  const changed = after.columns.flatMap((column) => column.cards).filter((card) => JSON.stringify(was.get(card.id)) !== JSON.stringify(card));
  const kept = new Set(after.columns.flatMap((column) => column.cards.map((card) => card.id)));
  const removed = [...was.values()].filter((card) => !kept.has(card.id));
  const touched = [...changed, ...removed];
  if (touched.length === 0) return 'board: update the columns';
  if (touched.length === 1) return `board: ${changed.length === 1 ? 'update' : 'remove'} "${touched[0].title}"`;
  return `board: update ${touched.length} cards`;
}

// The one warning a write that could not reach origin prints or logs; the board is written here as it
// always was.
export function notSyncedWarning(reason: string): string {
  return `board written here only, not on origin: ${reason}`;
}

// Why the `board` command refuses a change it could not get onto origin, or null where it writes the
// change here with notSyncedWarning. Refused in a linked worktree: its board is its branch's, so a card
// file written there is committed with the work and merged onto main with the column it had that day.
// The project's checkout keeps the fallback, since its next sync replays the uncommitted edit onto
// origin. A read changes nothing and is never refused. Only a dropped connection is worth running
// again, and a dropped push only once the card shows it did not land: a protected main or a damaged
// checkout refuses the same way every time.
export function notSyncedRefusal(inWorktree: boolean, changes: boolean, reason: string): string | null {
  if (!inWorktree || !changes) return null;
  const again = mayHaveLanded(reason) ? '; check the card (`board show <id>`) before running the command again' : droppedConnection(reason) ? '; run the command again once origin answers' : '';
  return `board not changed: ${reason.replace(/\.$/, '')}. Nothing was written here, since a card written in a worktree rides its branch onto main${again}.`;
}
