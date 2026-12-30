import type { ActionEntry } from './actions';
import type { Direction } from '../panes/terminals';
import { ARROW_KEYS } from './list-section-actions';

// The keys of a board, in a file of their own because actions.ts is at its 600-line ceiling.

const DIRECTIONS: Direction[] = ['left', 'down', 'up', 'right'];

export const BOARD_ACTIONS: ActionEntry[] = [
  ...DIRECTIONS.map((direction): ActionEntry => ({
    name: `board-select-${direction}`, description: `Move the selection ${direction}`,
    group: 'board', scope: 'board',
    action: { kind: 'board-select', direction },
    mac: ARROW_KEYS[direction], other: ARROW_KEYS[direction],
  })),
  ...DIRECTIONS.map((direction): ActionEntry => ({
    name: `board-move-${direction}`, description: `Move the card ${direction}`,
    group: 'board', scope: 'board',
    action: { kind: 'board-move', direction },
    mac: `Shift+${ARROW_KEYS[direction]}`, other: `Shift+${ARROW_KEYS[direction]}`,
  })),
  {
    name: 'board-attach', description: 'Make this card a subtask of the one above',
    group: 'board', scope: 'board', action: { kind: 'board-attach' }, mac: 'Tab', other: 'Tab',
  },
  {
    name: 'board-detach', description: 'Cut this card loose from its parent',
    group: 'board', scope: 'board', action: { kind: 'board-detach' }, mac: 'Shift+Tab', other: 'Shift+Tab',
  },
  {
    name: 'board-open', description: 'Open the card: its notes, its parent, its subtasks, its comments',
    group: 'board', scope: 'board', action: { kind: 'board-open' }, mac: 'Enter', other: 'Enter',
  },
  {
    name: 'board-instruction', description: 'Read the instruction the card waits on, and let its column run it',
    group: 'board', scope: 'board', action: { kind: 'board-instruction' }, mac: 'I', other: 'I',
  },
  {
    name: 'board-run', description: 'Run the column\'s instruction on the card again',
    group: 'board', scope: 'board', action: { kind: 'board-run' }, mac: 'Shift+R', other: 'Shift+R',
  },
  {
    name: 'board-column', description: 'Set up the column: its name, place and type, its instruction and agent, where its cards go; or delete it',
    group: 'board', scope: 'board', action: { kind: 'board-column' }, mac: 'O', other: 'O',
  },
  {
    name: 'board-column-add', description: 'Add a column',
    group: 'board', scope: 'board', action: { kind: 'board-column-add' }, mac: 'Shift+N', other: 'Shift+N',
  },
  // Not Enter, which a click shares (conventions-rule-1): a title box that opened from a click came up
  // selected, and the next key typed replaced the title (board-decision-10).
  {
    name: 'board-edit-title', description: "Edit the card's title",
    group: 'board', scope: 'board', action: { kind: 'board-edit', field: 'title' }, mac: 'T', other: 'T',
  },
  {
    name: 'board-edit-notes', description: "Edit the card's description",
    group: 'board', scope: 'board', action: { kind: 'board-edit', field: 'notes' }, mac: 'E', other: 'E',
  },
  {
    name: 'board-edit-branch', description: "Edit the card's branch",
    group: 'board', scope: 'board', action: { kind: 'board-edit', field: 'branch' }, mac: 'B', other: 'B',
  },
  {
    name: 'board-edit-pull-request', description: "Edit the card's pull request number",
    group: 'board', scope: 'board', action: { kind: 'board-edit', field: 'pullRequest' }, mac: 'R', other: 'R',
  },
  {
    name: 'board-edit-assignee', description: 'Edit who is working the card',
    group: 'board', scope: 'board', action: { kind: 'board-edit', field: 'assignee' }, mac: 'A', other: 'A',
  },
  {
    name: 'board-comment', description: 'Add a comment to the card',
    group: 'board', scope: 'board', action: { kind: 'board-edit', field: 'comment' }, mac: 'C', other: 'C',
  },
  {
    name: 'board-search', description: 'Find any card by its title or what is written on it, a finished one however old',
    group: 'board', scope: 'board', action: { kind: 'board-search' }, mac: '/', other: '/',
  },
  {
    name: 'board-add', description: 'Add a card',
    group: 'board', scope: 'board', action: { kind: 'board-add' }, mac: 'N', other: 'N',
  },
  {
    name: 'board-delete', description: 'Move the card to the cancelled column; in a finished or cancelled one, delete it and its subtasks after a confirmation',
    group: 'board', scope: 'board', action: { kind: 'board-delete' }, mac: 'D', other: 'D',
  },
  {
    name: 'board-priority', description: "Cycle the card's priority",
    group: 'board', scope: 'board', action: { kind: 'board-priority' }, mac: 'P', other: 'P',
  },
  {
    name: 'board-sort', description: 'Sort the board: priority, last changed, created or own order',
    group: 'board', scope: 'board', action: { kind: 'board-sort' }, mac: 'S', other: 'S',
  },
  {
    name: 'board-filter', description: 'Filter the cards: needs me, running, changed today, or any field',
    group: 'board', scope: 'board', action: { kind: 'board-filter' }, mac: 'F', other: 'F',
  },
  {
    name: 'board-filter-reset', description: 'Clear the filter',
    group: 'board', scope: 'board', action: { kind: 'board-filter-reset' }, mac: 'Shift+F', other: 'Shift+F',
  },
  {
    name: 'board-display', description: 'Choose the fields every card shows',
    group: 'board', scope: 'board', action: { kind: 'board-display' }, mac: 'V', other: 'V',
  },
  // The milestone the board shows (board-decision-13): M walks the switcher, Shift+M opens it as a list.
  {
    name: 'board-milestone-next', description: 'Show the next milestone\'s cards',
    group: 'board', scope: 'board', action: { kind: 'board-milestone-next' }, mac: 'M', other: 'M',
  },
  {
    name: 'board-milestone-pick', description: 'Pick the milestone the board shows, or close or reopen one',
    group: 'board', scope: 'board', action: { kind: 'board-milestone-pick' }, mac: 'Shift+M', other: 'Shift+M',
  },
  {
    name: 'board-mark', description: 'Mark the card, or unmark it, for G to give a milestone with others',
    group: 'board', scope: 'board', action: { kind: 'board-mark' }, mac: 'X', other: 'X',
  },
  {
    name: 'board-milestone-set', description: 'Give the marked cards, or this one, a milestone',
    group: 'board', scope: 'board', action: { kind: 'board-milestone-set' }, mac: 'G', other: 'G',
  },
  {
    name: 'board-undo', description: 'Undo the last board change',
    group: 'board', scope: 'board', action: { kind: 'board-undo' }, mac: 'U', other: 'U',
  },
];
