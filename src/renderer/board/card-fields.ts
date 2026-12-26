import { assigneeLabel, cardById, pullRequestLabel, selectionOf, type Board, type Card } from '../../shared/board/board';
import { PULL_REQUEST_WORDS, type PullRequestShown } from '../../shared/board/pull-request-status';
import { relativeAge } from '../../shared/app/age';

// The fields set from a short list beside them (card-picks.ts).
export type PickedField = 'column' | 'priority' | 'milestone' | 'assignee';

// What Enter, and so a click, does on a field the arrows can stop on: copy the branch, open the pull
// request, go to the parent card, or pick a value from a list.
export type CardFieldAction = { kind: 'copy'; text: string } | { kind: 'open'; url: string } | { kind: 'go'; id: string } | { kind: 'pick'; field: PickedField };

// Spelled out, so card-properties.ts, which finds a field by its label, cannot ask for one that is not drawn.
export type CardFieldLabel =
  'Column' | 'Priority' | 'Milestone' | 'Branch' | 'Pull request' | 'Worked by' | 'Subtask of' | 'Created' | 'Edited';

// One labelled line of the card's window. `exact` is the stamp a relative date was read from, shown on
// hover; `priority` marks the field drawn as a chip in that priority's colour.
export type CardField = {
  label: CardFieldLabel;
  text: string;
  priority?: Card['priority'];
  exact?: string;
  action?: CardFieldAction;
};

// The card's details block: what it is, where it is, what it is in flight as, what it belongs to, and
// how old it is. Pure so the rules in it are pinned by a test; the window only draws them.
export function cardFields(board: Board, card: Card, pull: PullRequestShown | undefined, now?: number): CardField[] {
  const at = selectionOf(board, card.id);
  const parent = card.parent === null ? undefined : cardById(board, card.parent);
  // A card written before timestamps existed has none, and a hand-written date the clock cannot read
  // says nothing rather than "Invalid Date". Both come back null and drop out of the block.
  const added = card.createdAt === undefined ? null : relativeAge(card.createdAt, now);
  const edited = card.updatedAt === undefined ? null : relativeAge(card.updatedAt, now);
  const fields: (CardField | null)[] = [
    at ? { label: 'Column', text: board.columns[at.column].name, action: { kind: 'pick', field: 'column' } } : null,
    { label: 'Priority', text: card.priority, priority: card.priority, action: { kind: 'pick', field: 'priority' } },
    // This and Worked by are always drawn, so an empty one is there for the arrows to stop on.
    { label: 'Milestone', text: card.milestone ?? 'none', action: { kind: 'pick', field: 'milestone' } },
    card.branch === undefined ? null : { label: 'Branch', text: card.branch, action: { kind: 'copy', text: card.branch } },
    card.pullRequest === undefined ? null : {
      label: 'Pull request',
      text: [pullRequestLabel(card.pullRequest), ...(pull?.status ? [PULL_REQUEST_WORDS[pull.status]] : [])].join(' · '),
      ...(pull?.url ? { action: { kind: 'open', url: pull.url } as const } : {}),
    },
    { label: 'Worked by', text: assigneeLabel(card) ?? 'no one', action: { kind: 'pick', field: 'assignee' } },
    parent ? { label: 'Subtask of', text: parent.title, action: { kind: 'go', id: parent.id } } : null,
    added === null ? null : { label: 'Created', text: added, exact: card.createdAt },
    // The words, not the stamps: a card is stamped when `n` makes it and again when you finish typing
    // its title, so no card ever carries two equal stamps to compare.
    edited === null || edited === added ? null : { label: 'Edited', text: edited, exact: card.updatedAt },
  ];
  return fields.filter((field): field is CardField => field !== null);
}
