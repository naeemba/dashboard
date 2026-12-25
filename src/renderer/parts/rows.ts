import './parts.css';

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

function part(className: string, ...content: (Node | string | null | undefined)[]): HTMLElement {
  const element = document.createElement('div');
  element.className = className;
  element.append(...content.filter((each) => each !== null && each !== undefined));
  return element;
}

function row(role: string, { name, detail, tag, end, below, isShort = false, onPress }: RowText, lead?: Node): HTMLElement {
  const label = part('base-row-name', name);
  if (tag !== undefined) {
    const word = document.createElement('span');
    word.className = 'base-row-tag';
    word.textContent = tag;
    label.append(word);
  }
  const made = part(`base-row${isShort ? ' short' : ''}`,
    part('base-row-line', lead, part('base-row-words', label, detail === undefined ? null : part('base-row-detail', detail)), end ? part('base-row-end', end) : null),
    below);
  made.setAttribute('role', role);
  made.setAttribute('aria-label', detail === undefined ? name : `${name}. ${detail}`);
  made.tabIndex = -1;
  if (onPress !== undefined) {
    made.tabIndex = 0;
    made.addEventListener('click', onPress);
    made.addEventListener('keydown', (event) => {
      if (event.target !== made || event.repeat || (event.key !== ' ' && event.key !== 'Enter')) return;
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
  return checked(row('radio', text, part(`base-radio${isOn ? ' on' : ''}`)), isOn);
}

// On or off by itself.
export function switchRow({ isOn, ...text }: Omit<RowText, 'end'> & { isOn: boolean }): HTMLElement {
  return checked(row('switch', { ...text, end: baseSwitch(isOn) }), isOn);
}

// Any other: what it holds is in its `end`.
export const plainRow = (text: RowText): HTMLElement => row('group', text);

// The drawing alone: the row it is in is what a person presses and what a screen reader reads.
export const baseSwitch = (isOn: boolean): HTMLElement => part(`base-switch${isOn ? ' on' : ''}`);

// `label` names the box for a screen reader; nothing of it is drawn.
export function groupBox({ role = 'group', label }: { role?: 'group' | 'radiogroup'; label: string }, ...rows: HTMLElement[]): HTMLElement {
  const box = part('base-group', ...rows);
  box.setAttribute('role', role);
  box.setAttribute('aria-label', label);
  return box;
}
