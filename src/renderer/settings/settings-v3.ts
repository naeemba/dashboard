import './settings.css';
import './settings-v3.css';
import { keycaps } from '../keys/keycaps';
import { baseButton, selectControl, valueControl } from '../parts/button';
import { part } from '../parts/part';
import { groupBox, plainRow, switchRow } from '../parts/rows';
import type { DrawnRow, RowDrawing, SettingsLook } from './settings-look';

type EndControl = Exclude<RowDrawing['control'], 'switch' | 'text'>;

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

export const newLook: SettingsLook = {
  row(row, { isSelected, isArmed, usual }) {
    const made = drawn(row, isArmed, usual);
    made.element.classList.toggle('current', isSelected);
    return made;
  },
  list: (title, rows) => groupBox({ label: title }, ...rows),
  boxClass: 'base-value typing settings-box',
  editButton(key, label, onPress) {
    const button = baseButton({ text: label, kind: 'bare', onPress });
    button.prepend(keycaps(key));
    return button;
  },
};
