import { relativeAge } from '../../shared/app/age';
import { assigneeLabel, childColumns, type Board, type Card, type Priority } from '../../shared/board/board';
import { counted } from '../../shared/workers/worker-roster';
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

// The glyph a field has in the menu and on the card. A card draws a priority as its stripe, so it has
// none here, and subtasks as a bar with no glyph, so theirs is only ever in the menu.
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
  comments?: string;
  flight?: { field: 'branch' | 'pullRequest'; text: string };
  assignee?: string;
  age?: string;
  // The column each subtask is in, empty when there are none to draw.
  subtasks: number[];
};

export function drawnFields(
  board: Board, card: Card, status: PullRequestStatus | null | undefined, shown: readonly DisplayField[], now?: number,
): DrawnFields {
  const shows = (field: DisplayField) => shown.includes(field);
  // The branch and the pull request share one line, and the glyph at its end is the pull request's.
  const inFlight = {
    ...card,
    branch: shows('branch') ? card.branch : undefined,
    pullRequest: shows('pullRequest') ? card.pullRequest : undefined,
  };
  const flight = flightLine(inFlight, shows('pullRequest') ? status : undefined);
  const count = card.comments?.length;
  return {
    priority: shows('priority') ? card.priority : undefined,
    milestone: shows('milestone') ? card.milestone : undefined,
    comments: shows('comments') && count !== undefined ? counted(count, 'comment') : undefined,
    flight: flight === '' ? undefined : { field: inFlight.pullRequest === undefined ? 'branch' : 'pullRequest', text: flight },
    assignee: shows('assignee') ? assigneeLabel(card) : undefined,
    age: shows('age') && card.createdAt !== undefined ? relativeAge(card.createdAt, now) ?? undefined : undefined,
    subtasks: shows('subtasks') ? childColumns(board, card.id) : [],
  };
}
