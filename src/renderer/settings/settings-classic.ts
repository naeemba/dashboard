import { keycaps } from '../keys/keycaps';
import { part } from '../parts/part';
import type { SettingsLook } from './settings-look';
import { shownValue, type SettingsRow } from './settings-rows';

// The settings screen's rows while `appearance.v3` is off.

function valueElement(row: SettingsRow, isArmed: boolean, usual: string | null): HTMLElement {
  const value = part('span', 'settings-value');
  if (row.kind === 'color') {
    const swatch = part('span', 'settings-swatch');
    swatch.style.background = row.value;
    value.append(swatch);
  }
  if (isArmed) value.append('press a key…');
  else if (row.kind === 'key' && row.binding !== null) value.append(keycaps(row.binding));
  else value.append(shownValue(row));
  if (row.kind === 'key' && row.binding === null) value.classList.add('unbound');
  if (usual !== null) value.append(part('span', 'settings-default', `default ${usual}`));
  return value;
}

export const classicLook: SettingsLook = {
  row(row, { isSelected, isArmed, usual }) {
    const label = part('span', 'settings-label', row.label, row.about === undefined ? null : part('span', 'settings-about', row.about));
    const value = valueElement(row, isArmed, usual);
    const element = part('li', 'settings-row', label, value);
    element.classList.toggle('selected', isSelected);
    return { element, value };
  },
  list: (_title, rows) => part('ul', '', ...rows),
  boxClass: 'settings-edit',
  editButton(key, label, onPress) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'settings-edit-action';
    button.append(keycaps(key), label);
    button.addEventListener('click', onPress);
    return button;
  },
};
