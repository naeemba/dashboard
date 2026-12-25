import './parts.css';
import { isModified } from '../keys/shortcuts';
import { part } from './part';

// The v3 look's box of rows, and the rows in it: one to choose out of several, one with a switch, and one that
// ends in any other control. A row is an element with a role rather than a <button>, since it can hold one.

type RowText = {
  name: string;
  detail?: string;
  // A word beside the name, muted.
  tag?: string;
  // At the row's end: a status, a select control, a glyph.
  end?: Node | null;
  // Under the line and still in the row: what belongs to it while it is the one chosen.
  below?: Node | null;
  // For a row of one line.
  isShort?: boolean;
  // Left out where whatever holds the rows moves the keyboard between them and presses them itself.
  onPress?: () => void;
};

function row(role: string, { name, detail, tag, end, below, isShort = false, onPress }: RowText, lead?: Node): HTMLElement {
  const label = part('div', 'base-row-name', name, tag === undefined ? null : part('span', 'base-row-tag', tag));
  const made = part('div', `base-row${isShort ? ' short' : ''}`,
    part('div', 'base-row-line', lead, part('div', 'base-row-words', label, detail === undefined ? null : part('div', 'base-row-detail', detail)), end ? part('div', 'base-row-end', end) : null),
    below);
  made.setAttribute('role', role);
  made.setAttribute('aria-label', [name, tag, detail].filter((text) => text !== undefined).join('. '));
  made.tabIndex = -1;
  if (onPress !== undefined) {
    made.tabIndex = 0;
    made.addEventListener('click', onPress);
    made.addEventListener('keydown', (event) => {
      if (event.target !== made || isModified(event) || event.repeat || (event.key !== ' ' && event.key !== 'Enter')) return;
      event.preventDefault();
      onPress();
    });
  }
  return made;
}

function checked(element: HTMLElement, isOn: boolean): HTMLElement {
  element.setAttribute('aria-checked', String(isOn));
  return element;
}

// One of several, in a group of the role `radiogroup`.
export function choiceRow({ isOn, ...text }: RowText & { isOn: boolean }): HTMLElement {
  return checked(row('radio', text, part('div', `base-radio${isOn ? ' on' : ''}`)), isOn);
}

// On or off by itself.
export function switchRow({ isOn, ...text }: Omit<RowText, 'end'> & { isOn: boolean }): HTMLElement {
  return checked(row('switch', { ...text, end: baseSwitch(isOn) }), isOn);
}

// Any other: what it holds is in its `end`.
export const plainRow = (text: RowText): HTMLElement => row('group', text);

// The drawing alone: the row it is in is what a person presses and what a screen reader reads.
export const baseSwitch = (isOn: boolean): HTMLElement => part('div', `base-switch${isOn ? ' on' : ''}`);

// `label` names the box for a screen reader; nothing of it is drawn.
export function groupBox({ role = 'group', label }: { role?: 'group' | 'radiogroup'; label: string }, ...rows: HTMLElement[]): HTMLElement {
  const box = part('div', 'base-group', ...rows);
  box.setAttribute('role', role);
  box.setAttribute('aria-label', label);
  return box;
}
