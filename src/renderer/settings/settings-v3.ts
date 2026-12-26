import './settings-v3.css';
import { keycaps } from '../keys/keycaps';
import { baseButton, selectControl, valueControl } from '../parts/button';
import { part } from '../parts/part';
import { groupBox, plainRow, switchRow } from '../parts/rows';
import type { DrawnRow, SettingsLook } from './settings-look';
import { controlOf, shownValue, type RowControl, type SettingsRow } from './settings-rows';

// The settings screen's rows in the v3 look, from the base parts.

// A button in a row is only what the row does, drawn: its click goes on to the row, which acts once, and the
// keyboard stays on the screen.
const pressedByRow = (): void => undefined;

function controlElement(row: SettingsRow, control: Exclude<RowControl, 'switch'>, isArmed: boolean): HTMLElement {
  const text = shownValue(row);
  if (isArmed) return valueControl({ text: 'press a key…', isTyping: true });
  switch (control) {
    case 'list': return selectControl({ label: row.label, value: text, onPress: pressedByRow });
    case 'open': return baseButton({ text: 'Open', onPress: pressedByRow });
    case 'reset': return baseButton({ text: 'Reset', onPress: pressedByRow });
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
  for (const button of value.querySelectorAll('button')) button.tabIndex = -1;
  return { element: plainRow({ ...words, end: value }), value };
}

export const newLook: SettingsLook = {
  row(row, { isSelected, isArmed, usual }) {
    const made = drawn(row, isArmed, usual);
    made.element.classList.toggle('current', isSelected);
    return made;
  },
  list: (title, rows) => groupBox({ label: title }, ...rows),
  editButton(key, label, onPress) {
    const button = baseButton({ text: label, kind: 'bare', onPress });
    button.prepend(keycaps(key));
    return button;
  },
};
