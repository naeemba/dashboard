import { DEFAULT_COLUMNS, PRIORITIES, type Priority } from '../../shared/board/board';
import { capital } from '../app/capital';
import { icon } from '../app/icons';
import { isModified } from '../keys/shortcuts';
import { openOverlay } from '../app/overlay';
import { baseButton, baseIconButton, chip, fieldRow, selectControl, valueControl } from './button';
import { editableText } from './editable-text';
import { columnGlyph, drawGlyph, priorityGlyph } from './glyphs';
import { choiceRow, groupBox, plainRow, switchRow } from './rows';
import { chooseOption, tickOptions } from './select';
import { walkParts } from './walk-parts';

// Every base part, live, in the theme the app is in: the page to look at when a part or a token
// changes, and to try the keyboard on. Opened from the settings screen while appearance.v3 is on.
// Nothing here is saved.

const nothing = (): void => undefined;

function element(className: string, ...content: (Node | string)[]): HTMLElement {
  const made = document.createElement('div');
  made.className = className;
  made.append(...content);
  return made;
}

function section(title: string, ...content: Node[]): HTMLElement {
  const heading = document.createElement('h3');
  heading.textContent = title;
  const made = document.createElement('section');
  made.append(heading, ...content);
  return made;
}

// A field that redraws itself with what its menu answered, as a screen redraws the field it changed.
function choice<Value extends string>(
  options: readonly { name: string; value: Value }[], glyphOf: ((value: Value) => HTMLElement) | undefined, start: Value,
  draw: (value: Value, name: string, open: () => void) => HTMLElement, heading: string,
): HTMLElement {
  const slot = element('base-demo-slot');
  function show(value: Value): HTMLElement {
    const drawn = draw(value, options.find((option) => option.value === value)?.name ?? value, () => void open(value));
    slot.replaceChildren(drawn);
    return drawn;
  }
  async function open(current: Value): Promise<void> {
    const chosen = await chooseOption(slot.firstElementChild as HTMLElement, {
      heading, current, options: options.map((option) => ({ ...option, glyph: glyphOf?.(option.value) })),
    });
    if (chosen) show(chosen.value).focus();
  }
  show(start);
  return slot;
}

function fields(): HTMLElement {
  const columnOf = (name: string): HTMLElement => drawGlyph(columnGlyph(name));
  const priorityOf = (priority: Priority): HTMLElement => drawGlyph(priorityGlyph(priority));
  return section(
    'Field row',
    choice(DEFAULT_COLUMNS.map((name) => ({ name, value: name })), columnOf, 'Doing',
      (value, name, onPress) => fieldRow({ label: 'Column', value: name, glyph: columnOf(value), onPress }), 'Change column...'),
    choice(PRIORITIES.map((value) => ({ name: capital(value), value })), priorityOf, 'high',
      (value, name, onPress) => fieldRow({ label: 'Priority', value: name, glyph: priorityOf(value), onPress }), 'Change priority...'),
    fieldRow({ label: 'Assignee', value: null, unset: 'Assign', glyph: icon('assignee'), onPress: nothing }),
    fieldRow({ label: 'Branch', value: 'discount-codes', glyph: icon('branch'), onPress: nothing, disabled: true }),
    fieldRow({ label: 'Working in', value: 'terminal 2', glyph: icon('claude') }),
  );
}

// The button stays as it is while its menu ticks, so the menu alone shows what is on.
function ticks(): HTMLElement {
  const on = new Set(['Branch']);
  const button = baseButton({ text: 'Display', glyph: 'display', onPress: () => void open() });
  async function open(): Promise<void> {
    await tickOptions(button, {
      heading: 'Show on every card', options: ['Branch', 'Age'].map((name) => ({ name, value: name })),
      isOn: (name) => on.has(name),
      toggle: (name) => { if (!on.delete(name)) on.add(name); },
    });
    button.focus();
  }
  return button;
}

// Drawn again at each press, as a screen does with what the row set; the keyboard stays on the row.
function rows(): HTMLElement {
  const slot = element('base-demo-slot');
  let chosen = 'Protected';
  let isOn = true;
  function draw(pressed?: number): void {
    slot.replaceChildren(groupBox({ role: 'radiogroup', label: 'Permissions' }, ...[['Protected', 'Works freely inside the project'], ['Ask me', 'Asks before it acts']].map(([name, detail]) => (
      choiceRow({ name, detail, isOn: chosen === name, tag: name === 'Protected' ? 'Suggested' : undefined, onPress: () => { chosen = name; draw(name === 'Protected' ? 0 : 1); } })))),
    element('base-demo-gap'), groupBox({ label: 'Notices' },
      switchRow({ name: 'Sound', detail: 'A short sound when an agent needs you', isOn, onPress: () => { isOn = !isOn; draw(2); } }),
      plainRow({ name: 'Text size', end: selectControl({ label: 'Text size', value: '13', onPress: nothing }), isShort: true })));
    if (pressed !== undefined) slot.querySelectorAll<HTMLElement>('.base-row')[pressed].focus();
  }
  draw();
  return slot;
}

export function openPartsDemo(closed: () => void): void {
  function close(): void {
    remove();
    closed();
  }
  const { dialog, frame, remove } = openOverlay('base-parts', close, {
    size: 'large', title: ['settings', 'Base parts'], keys: 'The arrows and Tab walk the parts. Enter presses one. Escape closes.',
  });
  const keep = (typed: string): string => typed;
  dialog.append(element(
    'base-demo',
    element(
      'base-demo-column',
      section('Editable text', editableText({
        label: 'Title', text: 'Discount codes at checkout', placeholder: 'A title', save: (typed) => typed.trim() || 'Discount codes at checkout',
      }), editableText({
        label: 'Description', text: 'One code per order, never stacked.\nAn expired code says when it ended.', placeholder: 'Add a description...', multiline: true, save: keep,
      }), editableText({ label: 'Notes', text: '', placeholder: 'Add notes...', multiline: true, save: keep }),
      editableText({ label: 'Card', text: 'Cannot be edited', placeholder: '', disabled: true, save: keep })),
      section('Button and icon button',
        ...[false, true].map((disabled) => element('base-demo-row',
          baseButton({ text: 'Save', kind: 'main', onPress: nothing, disabled }), baseButton({ text: 'Filter', glyph: 'filter', onPress: nothing, disabled }),
          baseButton({ text: 'Cancel', kind: 'bare', onPress: nothing, disabled }), baseIconButton({ text: 'Search cards', glyph: 'search', onPress: nothing, disabled }),
          baseIconButton({ text: 'Close', glyph: 'reset', kind: 'bare', onPress: nothing, disabled })))),
      section('Chip', element('base-demo-row',
        chip('v1.5', icon('milestone')), chip('2/3', drawGlyph(columnGlyph('Review'))), chip('42', icon('pullRequest'), { onPress: nothing }),
        chip('43', icon('pullRequest'), { onPress: nothing, disabled: true }))),
      section('Group box, choice row and switch', rows()),
    ),
    element(
      'base-demo-column',
      fields(),
      section('Select control', choice([{ name: 'The weekly cap', value: 'cap' }, { name: 'The daily pace', value: 'pace' }, { name: 'No limit', value: 'none' }], undefined, 'cap',
        (_value, name, onPress) => selectControl({ label: 'Limit', value: name, onPress }), 'Hold the usage to')),
      section('Value control', element('base-demo-row',
        valueControl({ text: '14' }), valueControl({ text: 'no cap', isUnset: true }), valueControl({ text: 'press a key…', isTyping: true }))),
      section('Menu of ticks', ticks()),
      section('Priority and column', element('base-demo-row', ...PRIORITIES.map((priority) => drawGlyph(priorityGlyph(priority)))),
        element('base-demo-row', ...DEFAULT_COLUMNS.map((name) => drawGlyph(columnGlyph(name))))),
      section('Type', ...['title', 'reading', 'row', 'small'].map((size) => element(`base-demo-type ${size}`, capital(size)))),
    ),
  ));
  walkParts(dialog);
  dialog.addEventListener('keydown', (event) => {
    if (isModified(event) || event.key !== 'Escape') return;
    event.preventDefault();
    close();
  });
  frame.querySelector<HTMLButtonElement>('.base-text-rest')?.focus();
}
