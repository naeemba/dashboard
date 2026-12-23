import { DEFAULT_COLUMNS, PRIORITIES, type Priority } from '../../shared/board/board';
import { icon } from '../app/icons';
import { isModified } from '../keys/shortcuts';
import { openOverlay } from '../app/overlay';
import { baseButton, baseIconButton, chip, fieldRow, selectControl } from './button';
import { editableText } from './editable-text';
import { columnGlyph, drawGlyph, priorityGlyph } from './glyphs';
import { chooseOption } from './select';
import { walkParts } from './walk-parts';

// Every base part, live, in the theme the app is in: the page to look at when a part or a token
// changes, and to try the keyboard on. Opened from the settings screen while appearance.v3 is on.
// Nothing here is saved.

const nothing = (): void => undefined;
const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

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
  draw: (value: Value, name: string, open: () => void) => HTMLButtonElement, heading: string,
): HTMLElement {
  const slot = element('base-demo-slot');
  function show(value: Value): HTMLButtonElement {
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
      (value, name, onPress) => fieldRow({ label: 'Column', value: name, unset: '', glyph: columnOf(value), onPress }), 'Change column...'),
    choice(PRIORITIES.map((value) => ({ name: capital(value), value })), priorityOf, 'high',
      (value, name, onPress) => fieldRow({ label: 'Priority', value: name, unset: '', glyph: priorityOf(value), onPress }), 'Change priority...'),
    fieldRow({ label: 'Assignee', value: null, unset: 'Assign', glyph: icon('assignee'), onPress: nothing }),
    fieldRow({ label: 'Branch', value: 'discount-codes', unset: '', glyph: icon('branch'), onPress: nothing, disabled: true }),
  );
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
        element('base-demo-row',
          baseButton({ text: 'Save', kind: 'main', onPress: nothing }), baseButton({ text: 'Filter', glyph: 'filter', onPress: nothing }),
          baseButton({ text: 'Cancel', kind: 'bare', onPress: nothing }), baseIconButton({ text: 'Search cards', glyph: 'search', onPress: nothing }),
          baseIconButton({ text: 'Close', glyph: 'reset', kind: 'bare', onPress: nothing })),
        element('base-demo-row',
          baseButton({ text: 'Save', kind: 'main', onPress: nothing, disabled: true }), baseButton({ text: 'Filter', glyph: 'filter', onPress: nothing, disabled: true }),
          baseButton({ text: 'Cancel', kind: 'bare', onPress: nothing, disabled: true }), baseIconButton({ text: 'Search cards', glyph: 'search', onPress: nothing, disabled: true }))),
      section('Chip', element('base-demo-row',
        chip('v1.5', icon('milestone')), chip('2/3', drawGlyph(columnGlyph('Review'))), chip('42', icon('pullRequest'), { onPress: nothing }),
        chip('43', icon('pullRequest'), { onPress: nothing, disabled: true }))),
    ),
    element(
      'base-demo-column',
      fields(),
      section('Select control', choice([{ name: 'The weekly cap', value: 'cap' }, { name: 'The daily pace', value: 'pace' }, { name: 'No limit', value: 'none' }], undefined, 'cap',
        (_value, name, onPress) => selectControl({ label: 'Limit', value: name, onPress }), 'Hold the usage to')),
      section('Priority and column', element('base-demo-row', ...PRIORITIES.map((priority) => drawGlyph(priorityGlyph(priority)))),
        element('base-demo-row', ...DEFAULT_COLUMNS.map((name) => drawGlyph(columnGlyph(name))))),
      section('Type', ...['title', 'reading', 'row', 'small'].map((size) => element(`base-demo-type ${size}`, capital(size)))),
    ),
  ));
  walkParts(dialog);
  dialog.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || isModified(event)) return;
    event.preventDefault();
    close();
  });
  frame.querySelector<HTMLButtonElement>('.base-text-rest')?.focus();
}
