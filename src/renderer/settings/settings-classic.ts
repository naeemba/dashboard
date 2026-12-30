import './settings.css';
import { keycaps } from '../keys/keycaps';
import { part } from '../parts/part';
import type { RowDrawing, SettingsLook } from './settings-look';

// The rows while `appearance.v3` is off.

function valueElement({ control, isUnset, text, binding, swatch }: RowDrawing, isArmed: boolean, usual: string | null): HTMLElement {
  const value = part('span', control === 'text' ? `settings-text${isUnset ? ' unset' : ''}` : 'settings-value');
  if (control === 'text') value.dir = 'auto';
  if (swatch !== undefined) {
    const drawn = part('span', 'settings-swatch');
    drawn.style.background = swatch;
    value.append(drawn);
  }
  if (isArmed) value.append('press a key…');
  else if (binding) value.append(keycaps(binding));
  else value.append(text);
  if (binding === null) value.classList.add('unbound');
  if (usual !== null) value.append(part('span', 'settings-default', `default ${usual}`));
  return value;
}

export const classicLook: SettingsLook = {
  row(row, { isSelected, isArmed, usual }) {
    const label = part('span', 'settings-label', row.label, row.about === undefined ? null : part('span', 'settings-about', row.about));
    const value = valueElement(row, isArmed, usual);
    const element = part('li', 'settings-row', label, value);
    element.classList.toggle('selected', isSelected);
    element.classList.toggle('with-text', row.control === 'text');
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
