import {
  allCards, cardAt, columnNamed, moveCardToColumn, PRIORITIES, isPriority, samePerson, selectionOf, setAssignee, setMilestone,
  setPriority, type Board, type Card, type Change, type Selection,
} from '../../shared/board/board';
import { milestoneFrom, milestoneNames } from '../../shared/board/milestones';
import type { Refused } from '../../shared/app/bridge';
import type { PickedField } from './card-fields';

// The short lists the card's window opens beside a field, and what a row of one does to the card.
// card-pick-popup.ts draws them.

// The fields whose list ends in a row for a new name.
export type TypedField = Extract<PickedField, 'milestone' | 'assignee'>;

// A row's value: undefined clears the field. A `typed` row asks for a name the board does not have yet.
export type CardPick = { kind: 'value'; value: string | undefined } | { kind: 'typed'; field: TypedField };
export type CardPickRow = { name: string; current: boolean; pick: CardPick };

const valueRow = (name: string, current: boolean): CardPickRow => ({ name, current, pick: { kind: 'value', value: name } });
const clearRow = (name: string): CardPickRow => ({ name, current: false, pick: { kind: 'value', value: undefined } });
const typedRow = (field: TypedField, name: string): CardPickRow => ({ name, current: false, pick: { kind: 'typed', field } });

// The people named on the board's cards, each once however it was typed, in name order.
function assignees(board: Board): string[] {
  const names: string[] = [];
  for (const { assignee } of allCards(board)) {
    if (assignee !== undefined && !names.some((name) => samePerson(name, assignee))) names.push(assignee);
  }
  return names.sort((first, second) => first.localeCompare(second));
}

export function cardPickRows(board: Board, card: Card, field: PickedField): CardPickRow[] {
  switch (field) {
    case 'column': {
      const at = selectionOf(board, card.id)?.column;
      return board.columns.map((column, index) => valueRow(column.name, index === at));
    }
    case 'priority': return PRIORITIES.map((priority) => valueRow(priority, priority === card.priority));
    case 'milestone': return [
      ...milestoneNames(board).map((name) => valueRow(name, name === card.milestone)),
      ...(card.milestone === undefined ? [] : [clearRow('No milestone')]),
      typedRow('milestone', 'New milestone…'),
    ];
    case 'assignee': {
      const { assignee } = card;
      return [
        ...assignees(board).map((name) => valueRow(name, assignee !== undefined && samePerson(name, assignee))),
        ...(assignee === undefined ? [] : [clearRow('No one')]),
        typedRow('assignee', 'Someone else…'),
      ];
    }
  }
}

// What a name typed for a `typed` row sets. Null for an empty box, which changes nothing: clearing has
// a row of its own.
export function typedPick(field: TypedField, text: string): { value: string } | Refused | null {
  const name = text.trim();
  if (name === '') return null;
  if (field === 'assignee') return { value: name };
  const read = milestoneFrom(name);
  return 'refused' in read ? read : { value: read.milestone ?? name };
}

// The board with the value set on the card, the same board when it had it already.
export function cardPickChange(board: Board, selection: Selection, field: PickedField, value: string | undefined): Change {
  const card = cardAt(board, selection);
  if (!card) return { board, selection };
  switch (field) {
    case 'column': return moveCardToColumn(board, selection, columnNamed(board, value ?? ''));
    case 'priority': return isPriority(value) && value !== card.priority ? setPriority(board, selection, value) : { board, selection };
    case 'milestone': return setMilestone(board, [card.id], value, selection);
    case 'assignee': return value === card.assignee ? { board, selection } : setAssignee(board, selection, value);
  }
}
