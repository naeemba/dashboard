import { isTitle, listedColumn, neighbourRow, newColumn, selectionOf, spelledIn, unlistedColumn, withoutEmptyUnlisted, type Board, type Card, type CardComment, type Column, type Selection } from './board';
import { columnRenames, withRenames } from './column-changes';
import { typeFromName } from './column-type';
import { isRecord } from '../app/is-record';

// The app's save, replayed onto the board as it is on disk now. The screen changes the board it last
// read or sent (`base`) into `next`; between that read and this write the `board` command may have
// moved a card, set a branch or added a comment. Writing `next` whole would put the board from before
// that command back over it: an agent moves its card to Review while you rename another one, and a
// second later the card is in Doing again with nothing on screen saying why.
//
// So the save is treated as the card-by-card difference between `base` and `next`, and that
// difference is applied to `onDisk`, the board read a moment before the write — the same idea as
// runBoardCommandOnLatest on the command's side. Whatever the save did not touch stays as the
// disk has it. Where both changed the same field of one card, or both moved it, the card with the newer
// `updatedAt` wins that field (the save on a tie), and comments are the union of both trails.
//
// The board's git sync replays a checkout's uncommitted board onto origin's with this too
// (board-sync-git.ts), where `next` can be a copy many commits old: there a save that always won would
// put a stale card's column back over the newer one origin holds (board-decision-5).
//
// A column renamed on either side is given its new name on the other two boards first, so the rest sees no
// rename at all: a card an agent put in QA while you renamed it goes along to the new name.
//
// An `onDisk` of null is a file that is gone or will not parse: nothing on disk to keep, so `next` is
// written as it is. Replaying onto an empty board instead would drop every card the save did not touch.
//
// ponytail: field-level, newest card wins, with no lock between the read and the write. A card deleted
// on one side and edited on the other stays deleted.
export function rebaseBoardChange(baseRead: Board, saved: Board, onDisk: Board | null): Board {
  const titledBase = withoutUntitled(baseRead);
  if (onDisk === null || sameBoard(titledBase, onDisk)) return withoutEmptyUnlisted(saved);
  const savedRenames = columnRenames(titledBase, saved);
  const latest = withRenames(onDisk, savedRenames);
  const renamedBase = withRenames(titledBase, savedRenames);
  const diskRenames = columnRenames(renamedBase, latest);
  const base = spelledAs(latest, withRenames(renamedBase, diskRenames));
  const next = spelledAs(latest, withRenames(saved, diskRenames));
  const result: Board = { ...latest, columns: mergedColumns(base, next, latest) };
  const before = cardsById(base);
  const after = cardsById(next);

  for (const id of before.keys()) {
    const found = after.has(id) ? null : selectionOf(result, id);
    if (found) removeAt(result, found);
  }

  for (const column of next.columns) {
    const order = column.cards.map((card) => card.id);
    const baseOrder = base.columns.find((entry) => entry.name === column.name)?.cards.map((card) => card.id) ?? [];
    // The cards in this column on both boards. A neighbour the save added, deleted or took to another
    // column does not make the card beside it a move: an agent moves `b` to Review while you delete the
    // `a` above it, and `b` still goes to Review.
    const stayed = new Set(order.filter((id) => before.get(id)?.column === column.name));
    for (const card of column.cards) {
      const was = before.get(card.id);
      const found = selectionOf(result, card.id);
      const onDisk = found && result.columns[found.column].cards[found.card];
      // Deleted on disk since the screen read it: the deletion is the newer word.
      if (was && !found) continue;
      const edited = was && onDisk ? editedCard(was.card, card, onDisk) : card;
      // A reorder never beats a column change. Swap `a` and `b` while an agent takes `a` to Review, and
      // both see a new stayed card above them; counting `a` as moved would pull it back into Todo.
      const leftOnDisk = found !== null && result.columns[found.column].name !== column.name;
      const moved = !was || was.column !== column.name
        || (!leftOnDisk && stayedAbove(baseOrder, card.id, stayed) !== stayedAbove(order, card.id, stayed));
      // Both took the card to a different column: the newer move stays where the disk has it.
      const diskMovedLater = Boolean(was && found && onDisk && leftOnDisk
        && result.columns[found.column].name !== was.column && newer(onDisk, card));
      if (found && (!moved || diskMovedLater)) {
        result.columns[found.column].cards[found.card] = edited;
        continue;
      }
      if (found) removeAt(result, found);
      insertInOrder(result.columns, column.name, edited, order);
    }
  }
  return withoutEmptyUnlisted(result);
}

// Puts `card` into the column of that name, in place, beside the neighbours it has in `order`. A column
// not there is one taken off the board while a card was put in it: the card is shown in it, unlisted.
export function insertInOrder(columns: Column[], name: string, card: Card, order: readonly string[]): void {
  let target = columns.find((column) => column.name === name);
  if (target === undefined) columns.push(target = unlistedColumn(name, []));
  const ids = target.cards.map((entry) => entry.id);
  target.cards.splice(neighbourRow(ids, order, card.id) ?? Math.min(order.indexOf(card.id), ids.length), 0, card);
}

// The base as a read of the file would give it. `n` saves its card before it has a title, and a read
// drops a card without one, so left in the base that card looks deleted on disk: you type its title,
// press Enter, and it is never saved.
function withoutUntitled(board: Board): Board {
  return { ...board, columns: board.columns.map((column) => ({ ...column, cards: column.cards.filter((card) => isTitle(card.title)) })) };
}

// The board with its columns named as `latest` spells them. A name is one column whatever its case
// (columnNamed), so two people adding `shipped` and `Shipped` by hand get one column, not two.
function spelledAs(latest: Board, board: Board): Board {
  const names = latest.columns.map((column) => column.name);
  return { ...board, columns: board.columns.map((column) => ({ ...column, name: spelledIn(names, column.name) })) };
}

// The columns on disk, with what the save says about them: a column only the save has is added beside
// its neighbours, one the save took off the board is unlisted, so it goes unless a card is still in it,
// a setting the save changed is laid over the disk's, and an order the save changed is the one they have.
// Without this a column added, taken out or given a type by hand is as it was again at the next sync, which
// puts origin's board back over the file.
function mergedColumns(base: Board, next: Board, latest: Board): Column[] {
  const listed = (board: Board, name: string): Column | undefined => board.columns[listedColumn(board, name)];
  const added = next.columns.filter(({ name, unlisted }) => unlisted !== true && listed(base, name) === undefined && listed(latest, name) === undefined);
  const columns = latest.columns.filter(({ name }) => !added.some((column) => column.name === name)).map((column) => {
    const takenOff = listed(base, column.name) !== undefined && listed(next, column.name) === undefined;
    if (column.unlisted === true || takenOff) return unlistedColumn(column.name, [...column.cards]);
    const settings = mergedSettings(column.name, listed(base, column.name)?.settings, listed(next, column.name)?.settings, column.settings);
    return newColumn(column.name, [...column.cards], settings);
  });
  const order = next.columns.map((column) => column.name);
  for (const { name, settings } of added) {
    const names = columns.map((column) => column.name);
    // The cards of a column the disk showed unlisted until this save put it on the board.
    const cards = latest.columns.find((column) => column.name === name)?.cards ?? [];
    columns.splice(neighbourRow(names, order, name) ?? names.length, 0, newColumn(name, [...cards], settings));
  }
  return inSavedOrder(base, next, columns);
}

// The save's order when it moved a column. One only the disk has stays beside its neighbours there.
function inSavedOrder(base: Board, next: Board, columns: Column[]): Column[] {
  const names = columns.map((column) => column.name);
  const orderIn = (board: Board): string[] => board.columns.map((column) => column.name).filter((name) => names.includes(name));
  const [before, wanted] = [orderIn(base), orderIn(next)];
  if (same(before.filter((name) => wanted.includes(name)), wanted.filter((name) => before.includes(name)))) return columns;
  for (const name of names) if (!wanted.includes(name)) wanted.splice(neighbourRow(wanted, names, name) ?? wanted.length, 0, name);
  return wanted.map((name) => columns[names.indexOf(name)]);
}

// Field by field, the save's change over the disk's. A column with no settings yet is taken as having
// the type its name says, which is what the app fills in: that is no change of the save's, and must not
// go over a type somebody chose.
function mergedSettings(name: string, was: unknown, now: unknown, onDisk: unknown): unknown {
  const before = was === undefined ? { type: typeFromName(name) } : was;
  if (now === undefined || same(before, now)) return onDisk;
  if (!isRecord(before) || !isRecord(now) || !isRecord(onDisk)) return now;
  const changed = changedSettings(before, now).map((field) => [field, now[field]]);
  return Object.fromEntries(Object.entries({ ...onDisk, ...Object.fromEntries(changed) }).filter(([, value]) => value !== undefined));
}

const AGENT_AND_MODEL = ['agent', 'model'];

// The settings that differ. The agent and the model go together, whichever of them changed: a model laid
// alone over somebody else's new agent is one that agent may not have (board-decision-33).
export function changedSettings(before: Record<string, unknown>, now: Record<string, unknown>): string[] {
  const differs = (field: string): boolean => !same(before[field], now[field]);
  const fields = new Set([...Object.keys(before), ...Object.keys(now), ...AGENT_AND_MODEL]);
  return [...fields].filter((field) => (AGENT_AND_MODEL.includes(field) ? AGENT_AND_MODEL.some(differs) : differs(field)));
}

// Compared as the file would hold them, which is the only equality the two writers share.
export function sameBoard(first: Board, second: Board): boolean {
  return first === second || JSON.stringify(first) === JSON.stringify(second);
}

export type Placed = { card: Card; column: string };

export function cardsById(board: Board): Map<string, Placed> {
  const placed = new Map<string, Placed>();
  for (const column of board.columns) {
    for (const card of column.cards) placed.set(card.id, { card, column: column.name });
  }
  return placed;
}

// Where each card of `before` was, by the names its columns have in `after`: a card in a renamed column is where
// it was (board-decision-34).
export const placedBefore = (before: Board, after: Board): Map<string, Placed> => cardsById(withRenames(before, columnRenames(before, after)));

function removeAt(board: Board, at: Selection): void {
  board.columns[at.column].cards.splice(at.card, 1);
}

// The fields the save changed, laid over the card as it is on disk. A field the disk changed too goes
// to the newer card, and `updatedAt` is the later of the two.
//
// Comments are appended and never rewritten, so the trail is the disk's with every one of the save's
// it lacks after it, one comment being one (at, body). Counting from the base instead, as this once
// did, adds the save's comments a second time when the disk already has them: the git sync replays a
// checkout's comment onto origin, and until that checkout catches up the next replay would again.
function editedCard(was: Card, now: Card, onDisk: Card): Card {
  const merged: Record<string, unknown> = { ...onDisk };
  const diskWins = newer(onDisk, now);
  for (const key of new Set([...Object.keys(was), ...Object.keys(now)]) as Set<keyof Card>) {
    if (key === 'comments' || key === 'updatedAt' || same(was[key], now[key])) continue;
    if (diskWins && !same(was[key], onDisk[key])) continue;
    if (now[key] === undefined) delete merged[key];
    else merged[key] = now[key];
  }
  if (!diskWins && now.updatedAt !== undefined) merged.updatedAt = now.updatedAt;
  const known = new Set((onDisk.comments ?? []).map(commentKey));
  const added: CardComment[] = (now.comments ?? []).filter((comment) => !known.has(commentKey(comment)));
  if (added.length > 0) merged.comments = [...(onDisk.comments ?? []), ...added];
  return merged as Card;
}

// Whether the disk's card was changed after the save's: ISO strings sort as the times they name. A
// card with no date loses to one with a date, and a tie goes to the save.
export function newer(onDisk: Card, now: Card): boolean {
  return (onDisk.updatedAt ?? '') > (now.updatedAt ?? '');
}

export function same(first: unknown, second: unknown): boolean {
  return JSON.stringify(first) === JSON.stringify(second);
}

function commentKey(comment: CardComment): string {
  return JSON.stringify([comment.at ?? null, comment.body]);
}

// The nearest card above `id` in `ids` that is one of `stayed`, or null for none.
function stayedAbove(ids: readonly string[], id: string, stayed: ReadonlySet<string>): string | null {
  for (let at = ids.indexOf(id) - 1; at >= 0; at -= 1) {
    if (stayed.has(ids[at])) return ids[at];
  }
  return null;
}
