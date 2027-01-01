import { relativeAge } from '../../shared/app/age';
import { assigneeLabel, childColumns, isFinishedColumn, type Board, type Card, type Priority } from '../../shared/board/board';
import type { IconName } from '../app/icons';
import { flightLine, type PullRequestStatus } from '../../shared/board/pull-request-status';

// Which of its fields every card on the board draws, one choice for the whole board, picked from the
// Display menu (board-decision-20). The title, the description, the parent and the line of a card in
// flight on this machine are not fields to choose: they are always drawn.
export const DISPLAY_FIELDS = ['priority', 'milestone', 'branch', 'pullRequest', 'assignee', 'age', 'comments', 'subtasks'] as const;
export type DisplayField = (typeof DISPLAY_FIELDS)[number];

export const DISPLAY_WORDS: Record<DisplayField, string> = {
  priority: 'Priority', milestone: 'Milestone', branch: 'Branch', pullRequest: 'Pull request and checks',
  assignee: 'Worked by', age: 'Age', comments: 'Comment count', subtasks: 'Subtasks',
};

// The glyph a field has in the menu and on the card. A priority's is drawn by its level (glyphs.ts).
export const DISPLAY_GLYPHS = {
  milestone: 'milestone', branch: 'branch', pullRequest: 'pullRequest', assignee: 'assignee', age: 'calendar',
  comments: 'comments', subtasks: 'subtasks',
} as const satisfies Record<Exclude<DisplayField, 'priority'>, IconName>;

// What a card drew before there was a choice, so a board nobody has set looks as it did.
const DEFAULT_DISPLAY: readonly DisplayField[] = ['priority', 'branch', 'pullRequest', 'assignee', 'comments', 'subtasks'];

// The choice as kept in the window's storage: the fields shown. Anything it cannot read is the default,
// and an empty list is a choice, the titles alone.
export function displayFromStored(text: string | null): readonly DisplayField[] {
  if (text === null) return DEFAULT_DISPLAY;
  try {
    const stored: unknown = JSON.parse(text);
    return Array.isArray(stored) ? DISPLAY_FIELDS.filter((field) => stored.includes(field)) : DEFAULT_DISPLAY;
  } catch {
    return DEFAULT_DISPLAY;
  }
}

export function toggledDisplay(shown: readonly DisplayField[], field: DisplayField): DisplayField[] {
  return DISPLAY_FIELDS.filter((each) => shown.includes(each) !== (each === field));
}

// What a card draws of its chosen fields; one left out is not chosen, or the card has nothing for it.
export type DrawnFields = {
  priority?: Priority;
  milestone?: string;
  comments?: number;
  branch?: string;
  // Its number and its status's glyph.
  pullRequest?: string;
  // The person as initials and the agent in its own words, with the whole label behind them.
  assignee?: { initials?: string; agent?: string; label: string };
  age?: string;
  // How many are finished of how many: 2/3.
  subtasks?: string;
};

export function drawnFields(
  board: Board, card: Card, status: PullRequestStatus | null | undefined, shown: readonly DisplayField[], now?: number,
): DrawnFields {
  const shows = (field: DisplayField) => shown.includes(field);
  const label = shows('assignee') ? assigneeLabel(card) : undefined;
  return {
    priority: shows('priority') ? card.priority : undefined,
    milestone: shows('milestone') ? card.milestone : undefined,
    comments: shows('comments') ? card.comments?.length : undefined,
    branch: shows('branch') ? card.branch : undefined,
    pullRequest: shows('pullRequest') && card.pullRequest !== undefined ? flightLine({ ...card, branch: undefined }, status) : undefined,
    assignee: label === undefined ? undefined : { initials: card.assignee && initials(card.assignee), agent: card.agent, label },
    age: shows('age') && card.createdAt !== undefined ? relativeAge(card.createdAt, now) ?? undefined : undefined,
    subtasks: shows('subtasks') ? subtaskCount(board, card.id) : undefined,
  };
}

// How many subtasks are finished of how many, 2/3; undefined with none.
export function subtaskCount(board: Board, id: string): string | undefined {
  const columns = childColumns(board, id);
  return columns.length === 0 ? undefined : `${columns.filter((column) => isFinishedColumn(board, column)).length}/${columns.length}`;
}

// The first letters of the first and last name, or the first two of a single one.
export function initials(name: string): string {
  const words = name.trim().split(/\s+/);
  const letters = words.length === 1 ? [...words[0]].slice(0, 2) : [words[0], words[words.length - 1]].map((word) => [...word][0]);
  return letters.join('').toUpperCase();
}
