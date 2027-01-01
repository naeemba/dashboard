import './parts.css';
import { icon, iconOnlyButton, type IconName } from '../app/icons';
import { part } from './part';

// The v3 look's button, chip, field row and the control a select opens from (docs/conventions says
// which to use where). Each one that is pressed is a real <button>, so Tab, Enter and Space work and its
// disabled state is the browser's; walkParts adds the arrows.

type Press = { onPress: () => void; disabled?: boolean };

// With no `onPress` it is a drawing: what it stands in is pressed, and Tab passes it.
function pressable(className: string, { onPress, disabled = false }: Partial<Press>, ...content: (Node | string)[]): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.disabled = disabled;
  button.append(...content);
  if (onPress === undefined) button.tabIndex = -1;
  else button.addEventListener('click', onPress);
  return button;
}

function named(text: string): HTMLElement {
  const name = document.createElement('span');
  name.className = 'base-name';
  name.textContent = text;
  return name;
}

// `main` is the one action a dialog is for, `bare` one that shows its fill only under the pointer.
export type ButtonKind = 'plain' | 'main' | 'bare';

export function baseButton({ text, glyph, kind = 'plain', ...press }: Partial<Press> & { text: string; glyph?: IconName; kind?: ButtonKind }): HTMLButtonElement {
  return pressable(`base-button ${kind}`, press, ...(glyph ? [icon(glyph)] : []), named(text));
}

// `text` is its tooltip and the name a screen reader reads.
export function baseIconButton({ text, glyph, kind = 'plain', onPress, disabled = false }: Omit<Press, 'onPress'> & { text: string; glyph: IconName; kind?: ButtonKind; onPress: (event: MouseEvent) => void }): HTMLButtonElement {
  const button = iconOnlyButton(`base-button icon-only ${kind}`, glyph, text, onPress);
  button.disabled = disabled;
  return button;
}

// A fact beside a name: a milestone, a count. Pressable only when given something to do.
export function chip(text: string, glyph?: Node, press?: Press): HTMLElement {
  const content = [...(glyph ? [glyph] : []), named(text)];
  if (press) return pressable('base-chip', press, ...content);
  const element = document.createElement('span');
  element.className = 'base-chip';
  element.append(...content);
  return element;
}

// One property of a thing: its glyph and its value. The label is not drawn, as the glyph says it, but
// it is the tooltip and what a screen reader reads. A null value shows `unset`, muted. Pressable only
// when given something to do.
export function fieldRow({ label, value, unset = '', glyph, ...press }: Partial<Press> & { label: string; value: string | null; unset?: string; glyph: Node }): HTMLElement {
  const shown = value ?? unset;
  const { onPress } = press;
  const row = onPress ? pressable('base-field', { ...press, onPress }, glyph, named(shown)) : document.createElement('div');
  if (!onPress) {
    row.className = 'base-field';
    // A plain div may not be named, and a screen reader would skip the label.
    row.role = 'group';
    row.append(glyph, named(shown));
  }
  row.classList.toggle('unset', value === null);
  row.title = label;
  row.setAttribute('aria-label', `${label}: ${shown}`);
  return row;
}

// The boxed control of a form, a settings row's, where the label stands beside it.
export function selectControl({ label, value, ...press }: Partial<Press> & { label: string; value: string }): HTMLButtonElement {
  const control = pressable('base-select', press, named(value), icon('collapse'));
  control.setAttribute('aria-label', `${label}: ${value}`);
  return control;
}

// The same box round a value with no menu, one that is typed or that the arrows change: the row it stands in is what a person presses.
// `isUnset` is a value nobody gave, in words; `isTyping` is waiting for what is typed. The box it is typed into is
// an <input> of the classes `base-value typing`.
export function valueControl({ text, glyph, isUnset = false, isTyping = false }: { text: string; glyph?: Node; isUnset?: boolean; isTyping?: boolean }): HTMLElement {
  return part('span', `base-value${isUnset ? ' unset' : ''}${isTyping ? ' typing' : ''}`, glyph, text);
}
