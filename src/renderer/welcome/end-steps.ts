import { newColumn } from '../../shared/board/board';
import { isActionOn } from '../../shared/features/features';
import { ACTIONS } from '../../shared/keys/actions';
import { bindingName } from '../../shared/settings/settings';
import { keycaps } from '../keys/keycaps';
import { columnGlyph, drawGlyph } from '../parts/glyphs';
import { part } from '../parts/part';
import { groupBox, plainRow } from '../parts/rows';
import { note, type Step, type StepContext } from './welcome-step';

// The first and the last step, which only tell.

export function firstStep(): Step {
  const worker = (column: string, name: string, doing: string): HTMLElement =>
    part('div', 'picture-worker', drawGlyph(columnGlyph(newColumn(column, []))), part('span', 'picture-name', name), part('span', 'picture-doing', doing));
  const picture = part('div', 'picture',
    part('div', 'picture-main',
      part('p', 'picture-label', 'You and your main agent'),
      part('p', 'picture-said', 'Add gift cards, and fix the cart that empties itself.'),
      part('p', 'picture-answer', 'Two workers are on it. I will tell you when they need you.')),
    part('div', 'picture-workers',
      part('p', 'picture-label', 'Its workers'),
      worker('Doing', 'gift-cards', 'Writing tests'), worker('Review', 'cart-fix', 'Ready for you'), worker('Done', 'search', 'Merged')));
  picture.setAttribute('aria-hidden', 'true');
  return {
    title: 'Welcome to Dashboard',
    text: 'You talk to one coding agent, it hands the work to others, and you watch over all of them in one window.',
    body: [picture, note('Seven short steps. Nearly all have a choice made already, so you can press Enter most of the way through.')],
    rows: [], next: 'Get started', hints: [],
  };
}

const KEYS: [string, string, string][] = [
  ['mode-terminals', 'Agents', 'Your main agent and its workers'],
  ['terminal-add-agent', 'New Agent', 'Open one more of the agent you chose, on the Agents view'],
  ['mode-board', 'Board', 'Every task as a card'],
  ['project-picker', 'Projects', 'Go to another project, or add one'],
  ['needs-you-next', 'Who needs you', 'Go to the agent that waits for an answer'],
  ['help', 'Help', 'Every other key'],
];

export function readyStep({ state, ports }: StepContext): Step {
  const settings = ports.settings();
  const rows = KEYS.flatMap(([action, name, detail]) => {
    const binding = settings.keys[action] ?? null;
    const entry = ACTIONS.find(({ name: known }) => known === action);
    // A key the person took off, or of a feature they turned off, does nothing.
    if (binding === null || entry === undefined || !isActionOn(entry, null)) return [];
    const row = plainRow({ name, detail, end: keycaps(binding) });
    row.classList.add('still');
    return [row];
  });
  return {
    title: 'Ready', text: 'These keys are enough to begin with.',
    body: [groupBox({ label: 'Keys' }, ...rows), note('These steps are in Settings too, whenever you want them again: ', keycaps(bindingName(settings, 'settings')))],
    rows: [], next: state.opened !== null ? `Open ${state.opened.name}` : ports.isAgain ? 'Done' : 'Open Dashboard', hints: [],
  };
}
