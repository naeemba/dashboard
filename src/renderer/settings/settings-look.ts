import './settings.css';
import './settings-v3.css';
import { keycaps } from '../keys/keycaps';
import { baseButton, selectControl, valueControl } from '../parts/button';
import { part } from '../parts/part';
import { plainRow, switchRow } from '../parts/rows';

// How a form's rows are drawn, apart from what they do: the settings screen's and a board column's.

// What is drawn at a row's end, by what Enter does on the row: turns it over, lists its values, takes a
// key or a typed value, or does the one thing it is for. A `text` is of many lines, so it is under the row's name,
// as wide as the row.
export type RowControl = 'switch' | 'list' | 'key' | 'value' | 'text' | 'copy' | 'open' | 'reset' | 'delete';

// `text` is what it is set to, in words.
export type RowDrawing = {
  label: string;
  // The sentence under its name.
  about?: string;
  control: RowControl;
  text: string;
  // Of a value nobody gave, which `text` then says in words.
  isUnset?: boolean;
  // Of a switch.
  isOn?: boolean;
  // Of a key: null while it is unbound.
  binding?: string | null;
  // A colour drawn before the value.
  swatch?: string;
};

export type RowState = {
  isSelected: boolean;
  // Waiting for the key to bind.
  isArmed: boolean;
  // The default of a row that is not as shipped, or null.
  usual: string | null;
};

// `value` is where the row's own box opens, in place of what is in it.
export type DrawnRow = { element: HTMLElement; value: HTMLElement };

type EndControl = Exclude<RowControl, 'switch' | 'text'>;

// A button here has no press of its own: a click on it is the row's, which acts once.
function controlElement({ label, control, text, isUnset, binding, swatch }: RowDrawing & { control: EndControl }, isArmed: boolean): HTMLElement {
  if (isArmed) return valueControl({ text: 'press a key…', isTyping: true });
  switch (control) {
    case 'list': return selectControl({ label, value: text });
    case 'copy': return part('div', 'settings-copy', part('span', '', text), baseButton({ text: 'Copy', glyph: 'copy' }));
    case 'open': return baseButton({ text: 'Open' });
    case 'reset': return baseButton({ text: 'Reset' });
    case 'delete': return baseButton({ text });
    case 'key': return binding ? keycaps(binding) : valueControl({ text, isUnset: true });
    case 'value': {
      const glyph = swatch === undefined ? undefined : part('span', 'settings-swatch');
      if (glyph !== undefined) glyph.style.background = swatch!;
      return valueControl({ text, glyph, isUnset });
    }
  }
}

function drawn(row: RowDrawing, isArmed: boolean, usual: string | null): DrawnRow {
  const { label, about, control, isOn = false } = row;
  const words = { name: label, detail: about, tag: usual === null ? undefined : `default ${usual}`, isShort: about === undefined };
  if (control === 'switch') {
    const element = switchRow({ ...words, isOn });
    return { element, value: element };
  }
  if (control === 'text') {
    const value = part('div', `settings-text${row.isUnset ? ' unset' : ''}`, row.text);
    value.dir = 'auto';
    return { element: plainRow({ ...words, below: value }), value };
  }
  const value = part('div', 'settings-control', controlElement({ ...row, control }, isArmed));
  return { element: plainRow({ ...words, end: value }), value };
}

export function settingsRow(row: RowDrawing, { isSelected, isArmed, usual }: RowState): DrawnRow {
  const made = drawn(row, isArmed, usual);
  made.element.classList.toggle('current', isSelected);
  return made;
}

// The class of the box a value is typed into.
export const SETTINGS_BOX = 'base-value typing settings-box';

// A button beside the key that does the same, such as those under a row's box.
export function editButton(key: string, label: string, onPress: () => void): HTMLButtonElement {
  const button = baseButton({ text: label, kind: 'bare', onPress });
  button.prepend(keycaps(key));
  return button;
}
