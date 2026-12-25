import type { Board, Card, Priority } from '../../shared/board/board';
import type { PullRequestShown } from '../../shared/board/pull-request-status';
import { capital } from '../../shared/app/capital';
import type { IconName } from '../app/icons';
import { columnGlyph, priorityGlyph, type Glyph } from '../parts/glyphs';
import { cardFields, type CardField, type CardFieldAction, type PickedField } from './card-fields';

// The card's fields as the v3 look draws them: a glyph and a value with no label, in named groups
// beside the card. What each field says and does is still card-fields.ts's.

export type CardProperty = {
  // Its tooltip and what a screen reader says.
  label: string;
  // Null shows `unset`, quiet.
  value: string | null;
  unset?: string;
  glyph: Glyph | IconName;
  action?: CardFieldAction;
  // Drawn hanging off the property above it: the pane somebody works in.
  under?: true;
};

export type PropertyGroup = { title: string; properties: CardProperty[] };

// How one value of a picked field is written and marked, in its row and in the list that sets it.
export function valueFace(field: PickedField, value: string): { name: string; glyph: Glyph | IconName } {
  switch (field) {
    case 'column': return { name: value, glyph: columnGlyph(value) };
    case 'priority': return { name: capital(value), glyph: priorityGlyph(value as Priority) };
    case 'milestone': return { name: value, glyph: 'milestone' };
    case 'assignee': return { name: value, glyph: 'assignee' };
  }
}

export function propertyGroups(board: Board, card: Card, pullRequest: PullRequestShown | undefined): PropertyGroup[] {
  const fields = new Map(cardFields(board, card, pullRequest).map((field) => [field.label, field]));
  const property = (field: CardField | undefined, glyph: Glyph | IconName, shown: Partial<CardProperty> = {}): CardProperty[] =>
    (field === undefined ? [] : [{ label: field.label, value: field.text, glyph, action: field.action, ...shown }]);
  const column = fields.get('Column');
  const priority = valueFace('priority', card.priority);
  const inFlight = [
    ...property(fields.get('Branch'), 'branch'),
    ...property(fields.get('Pull request'), 'pullRequest'),
  ];
  // Beside a branch, a missing pull request is news; on a card with neither, both are left out.
  if (card.branch !== undefined && card.pullRequest === undefined) {
    inFlight.push({ label: 'Pull request', value: null, unset: 'No pull request', glyph: 'pullRequest' });
  }
  return [
    {
      title: 'Properties',
      properties: [
        ...property(column, columnGlyph(column?.text ?? '')),
        ...property(fields.get('Priority'), priority.glyph, { value: priority.name }),
        ...property(fields.get('Worked by'), 'assignee', { value: card.assignee ?? null, unset: 'No one' }),
        ...(card.agent === undefined ? [] : [{ label: 'Working in', value: card.agent, glyph: 'claude', under: true } as const]),
      ],
    },
    { title: 'Milestone', properties: property(fields.get('Milestone'), 'milestone', { value: card.milestone ?? null, unset: 'No milestone' }) },
    { title: 'Branch', properties: inFlight },
    { title: 'Subtask of', properties: property(fields.get('Subtask of'), 'parent') },
  ].filter(({ properties }) => properties.length > 0);
}
