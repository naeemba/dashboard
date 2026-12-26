import { anchoredPopup, type PopupRow } from '../app/anchored-popup';
import { icon } from '../app/icons';
import { roomierSide } from '../app/popup-placement';

export type SelectOption<Value> = { name: string; value: Value; glyph?: HTMLElement };

// The key that takes a row at once, printed at its end: 1 to 9, and none past the ninth.
export function rowDigit(index: number): string | undefined {
  return index < 9 ? String(index + 1) : undefined;
}

type Menu<Value> = { heading: string; options: readonly SelectOption<Value>[] };

// Both menus below, which differ in what pressing a row does. The anchor reads as open meanwhile, and is
// brought into view first: a key can open the menu of a button that is scrolled off.
async function openMenu<Value>(
  anchor: HTMLElement,
  { heading, options }: Menu<Value>,
  isOn: (option: SelectOption<Value>) => boolean,
  press: (option: SelectOption<Value>) => Pick<PopupRow<SelectOption<Value>>, 'choice' | 'toggle'>,
  start?: string,
): Promise<SelectOption<Value> | undefined> {
  anchor.scrollIntoView({ block: 'nearest' });
  anchor.setAttribute('aria-expanded', 'true');
  const chosen = await anchoredPopup<SelectOption<Value>>({
    name: 'base-menu',
    anchor,
    side: roomierSide(anchor.getBoundingClientRect(), window.innerHeight),
    heading: () => heading,
    sections: () => [{
      title: null,
      rows: options.map((option, index) => ({
        key: String(index), shortcut: rowDigit(index), cells: cells(option, isOn(option), rowDigit(index)), ...press(option),
      })),
    }],
    start,
  });
  anchor.removeAttribute('aria-expanded');
  return chosen;
}

// The menu a field row or a select control opens beside itself. The arrows, Enter and Escape are the
// popup's; a digit takes its row. Answers the option chosen, not its value, so an option that clears
// the field can carry undefined; undefined is the menu put away. The anchor has the keyboard again
// after, unless the caller has drawn it anew.
export async function chooseOption<Value>(
  anchor: HTMLElement, { current, ...menu }: Menu<Value> & { current?: Value },
): Promise<SelectOption<Value> | undefined> {
  const on = menu.options.findIndex((option) => option.value === current);
  const chosen = await openMenu(anchor, menu, (option) => option === menu.options[on], (option) => ({ choice: option }), String(on));
  anchor.focus();
  return chosen;
}

// The menu a list of ticks is chosen from: Enter, Space, a click or a row's digit turns its option on or
// off and leaves the menu open. `isOn` is read again after each. Settles once it is put away; the anchor
// may have been redrawn by then, so the caller says where the keyboard goes.
export async function tickOptions<Value>(
  anchor: HTMLElement, { isOn, toggle, ...menu }: Menu<Value> & { isOn: (value: Value) => boolean; toggle: (value: Value) => void },
): Promise<void> {
  await openMenu(anchor, menu, (option) => isOn(option.value), (option) => ({ toggle: () => toggle(option.value) }));
}

function cells({ name, glyph }: SelectOption<unknown>, current: boolean, digit = ''): HTMLElement[] {
  const text = document.createElement('span');
  text.className = 'base-name';
  text.dir = 'auto';
  text.append(name);
  const end = document.createElement('span');
  end.className = 'base-menu-end';
  end.append(...(current ? [icon('copied')] : []), digit);
  return glyph === undefined ? [text, end] : [glyph, text, end];
}
