import './settings-v3.css';
import { keycaps } from '../keys/keycaps';
import { baseButton, selectControl, valueControl } from '../parts/button';
import { part } from '../parts/part';
import { groupBox, plainRow, switchRow } from '../parts/rows';
import type { DrawnRow, SettingsLook } from './settings-look';
import { controlOf, shownValue, type RowControl, type SettingsRow } from './settings-rows';

// The settings screen's rows in the v3 look, from the base parts.

// A button here has no press of its own: a click on it is the row's, which acts once.
function controlElement(row: SettingsRow, control: Exclude<RowControl, 'switch'>, isArmed: boolean): HTMLElement {
  const text = shownValue(row);
  if (isArmed) return valueControl({ text: 'press a key…', isTyping: true });
  switch (control) {
    case 'list': return selectControl({ label: row.label, value: text });
    case 'copy': return part('div', 'settings-copy', part('span', '', text), baseButton({ text: 'Copy', glyph: 'copy' }));
    case 'open': return baseButton({ text: 'Open' });
    case 'reset': return baseButton({ text: 'Reset' });
    case 'key': return row.kind === 'key' && row.binding !== null ? keycaps(row.binding) : valueControl({ text, isUnset: true });
    case 'value': {
      const swatch = row.kind === 'color' ? part('span', 'settings-swatch') : undefined;
      if (swatch !== undefined) swatch.style.background = text;
      return valueControl({ text, glyph: swatch, isUnset: 'value' in row && row.value === '' });
    }
  }
}

function drawn(row: SettingsRow, isArmed: boolean, usual: string | null): DrawnRow {
  const control = controlOf(row);
  const words = { name: row.label, detail: row.about, tag: usual === null ? undefined : `default ${usual}`, isShort: row.about === undefined };
  if (control === 'switch') {
    const element = switchRow({ ...words, isOn: 'value' in row && row.value === 'on' });
    return { element, value: element };
  }
  const value = part('div', 'settings-control', controlElement(row, control, isArmed));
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
