import type { Direction } from '../panes/terminals';
import type { ActionEntry } from './actions';

// The keys of the manager's list sections, queues, feedback, the pages and More, in a file of their own because
// actions.ts is at its 600-line ceiling; ACTIONS spreads them in where they were. Each is heard on its
// own section only, and no box takes letters on either, so a bare letter is free there.

// Every arrow's key, here rather than in actions.ts: it imports this file, so a value of its own
// would not be set yet when these are built.
export const ARROW_KEYS: Record<Direction, string> = { left: 'Left', down: 'Down', up: 'Up', right: 'Right' };

export const LIST_SECTION_ACTIONS: ActionEntry[] = [
  // The queues section. No box takes letters there, so the withdraw key is the workers popup's D.
  ...(['up', 'down'] as const).map((direction): ActionEntry => ({
    name: `queues-select-${direction}`, description: `Move the selection ${direction}`,
    group: 'queues', scope: 'queues', action: { kind: 'queues-select', direction },
    mac: ARROW_KEYS[direction], other: ARROW_KEYS[direction],
  })),
  {
    name: 'queues-open', description: 'Open the selected job\'s log',
    group: 'queues', scope: 'queues', action: { kind: 'queues-open' }, mac: 'Enter', other: 'Enter',
  },
  {
    name: 'queues-withdraw', description: 'Withdraw the queued start, or cancel the queued or running job, selected',
    group: 'queues', scope: 'queues', action: { kind: 'queues-withdraw' }, mac: 'D', other: 'D',
  },
  // The feedback section. No box takes letters there either, so each filter is a bare letter that walks
  // its values and back to all.
  ...(['up', 'down'] as const).map((direction): ActionEntry => ({
    name: `feedback-select-${direction}`, description: `Move the selection ${direction}`,
    group: 'feedback', scope: 'feedback', action: { kind: 'feedback-select', direction },
    mac: ARROW_KEYS[direction], other: ARROW_KEYS[direction],
  })),
  {
    name: 'feedback-open', description: 'Show or hide the selected entry whole, or open the card it is linked to',
    group: 'feedback', scope: 'feedback', action: { kind: 'feedback-open' }, mac: 'Enter', other: 'Enter',
  },
  {
    name: 'feedback-link', description: 'Link the selected entry and its repeats to a card, or to a new card made from it',
    group: 'feedback', scope: 'feedback', action: { kind: 'feedback-link' }, mac: 'C', other: 'C',
  },
  {
    name: 'feedback-tick', description: 'Tick the selected entry and its repeats handled, or take the tick off',
    group: 'feedback', scope: 'feedback', action: { kind: 'feedback-tick' }, mac: 'H', other: 'H',
  },
  ...([['level', 'L'], ['kind', 'K'], ['project', 'P'], ['triage', 'T']] as const).map(([filter, key]): ActionEntry => ({
    name: `feedback-filter-${filter}`, description: `Show only the next ${filter}, then every one again`,
    group: 'feedback', scope: 'feedback', action: { kind: 'feedback-filter', filter }, mac: key, other: key,
  })),
  {
    name: 'feedback-filter-reset', description: 'Show every new entry again, the filters off',
    group: 'feedback', scope: 'feedback', action: { kind: 'feedback-filter-reset' }, mac: 'Escape', other: 'Escape',
  },
  // A page's task items, links and buttons, in the order the page has them.
  ...(['up', 'down'] as const).map((direction): ActionEntry => ({
    name: `pages-select-${direction}`, description: `Move to the ${direction === 'up' ? 'previous' : 'next'} task item, link or button on the page`,
    group: 'pages', scope: 'pages', action: { kind: 'pages-select', direction },
    mac: ARROW_KEYS[direction], other: ARROW_KEYS[direction],
  })),
  {
    name: 'pages-activate', description: 'Tick or untick the selected item, or open the selected link or button',
    group: 'pages', scope: 'pages', action: { kind: 'pages-activate' }, mac: 'Enter', other: 'Enter',
  },
  // The More tab's rows, the sections with no tab of their own.
  ...(['up', 'down'] as const).map((direction): ActionEntry => ({
    name: `more-select-${direction}`, description: `Move the selection ${direction}`,
    group: 'more', scope: 'more', action: { kind: 'more-select', direction },
    mac: ARROW_KEYS[direction], other: ARROW_KEYS[direction],
  })),
  {
    name: 'more-open', description: 'Open the selected section',
    group: 'more', scope: 'more', action: { kind: 'more-open' }, mac: 'Enter', other: 'Enter',
  },
];
