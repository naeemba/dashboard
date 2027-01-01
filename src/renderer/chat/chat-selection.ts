import { clampIndex } from '../../shared/app/clamp-index';
import { nextInEntry, pressNext, type Walked } from '../../shared/chat/chat-commands';
import type { ChatCommand } from '../../shared/keys/actions';
import { placeAfter } from './chat-earlier';
import { DIAGRAM } from './chat-diagram-view';
import { PASTE_FACES, PDF_TILE, type DrawnEntry } from './chat-entries';
import { LINK_MENU } from './chat-link-menu';
import { walkTo } from './chat-summary';

// The Claude screen's selection: a drawn entry, or a turn's worked row in the summary view, and where
// the copy, paste, link and image keys last landed in it, so the next press on the same entry takes
// the one after.

export type PressCommand = Extract<ChatCommand, 'copy' | 'copy-rich' | 'copy-markdown' | 'link' | 'link-menu' | 'image'>;

export type ChatSelection = {
  // The drawn entry selected, null for none or a worked row.
  index(): number | null;
  // The row selected, an entry or a worked row.
  row(): HTMLElement | null;
  select(index: number | null): void;
  pick(row: HTMLElement | null): void;
  // Moves along the rows on screen; down from none stays on none.
  walk(step: number): void;
  // That many entries are now drawn above the ones there were, and the ones at `taken` are gone. One selected
  // there leaves the selection to the entry after it.
  shift(added: number, taken: readonly number[]): void;
  // Leaves nothing selected without redrawing it: a sent prompt, or a conversation gone.
  forget(): void;
  press(command: PressCommand): void;
};

const NONE: Record<PressCommand, string> = {
  'copy': 'This entry has no block to copy. A tool call or message shows its blocks once unfolded.',
  'copy-rich': 'This entry has no paste box to copy. A tool call or message shows its paste boxes once unfolded.',
  'copy-markdown': 'This entry has no paste box to copy. A tool call or message shows its paste boxes once unfolded.',
  'link': 'This entry has no link to follow. A tool call or message shows its links once unfolded.',
  'link-menu': 'This entry has no web or file link to open. A tool call or message shows its links once unfolded.',
  'image': 'This entry has no diagram, image or PDF to show. A tool call or message shows its pictures once unfolded.',
};

// What each key walks, in the order of the page; a second selector's come after all of the first's.
const TARGETS: Record<PressCommand, string[]> = {
  'copy': ['.chat-copy'],
  'copy-rich': [`.${PASTE_FACES['copy-rich'].className}`],
  'copy-markdown': [`.${PASTE_FACES['copy-markdown'].className}`],
  'link': ['a'],
  'link-menu': [`.${LINK_MENU}`],
  'image': [`img, .${DIAGRAM}`, `.${PDF_TILE}`],
};

// Only what you can see: a block, paste box or link inside a folded tool call or message would be copied or
// opened with nothing on screen saying which.
const targetsIn = (element: HTMLElement, command: PressCommand): HTMLElement[] => TARGETS[command]
  .flatMap((selector) => [...element.querySelectorAll<HTMLElement>(selector)]).filter((target) => target.checkVisibility());

export const isPressCommand = (command: ChatCommand): command is PressCommand => command in TARGETS;

export function createSelection(drawn: () => DrawnEntry[], rows: () => HTMLElement[], onNotice: (message: string) => void): ChatSelection {
  let selected: number | null = null;
  let selectedRow: HTMLElement | null = null;
  let pressed: Partial<Record<PressCommand, Walked | null>> = {};

  const row = (): HTMLElement | null => selectedRow ?? drawn()[selected ?? -1]?.element ?? null;

  function select(index: number | null): void {
    // Only a move resets the walks: the copy key's own click bubbles here and selects the same entry,
    // and a link's click never gets here.
    if (index !== selected) pressed = {};
    selectedRow?.classList.remove('selected');
    selectedRow = null;
    const entries = drawn();
    entries[selected ?? -1]?.element.classList.remove('selected');
    selected = index === null || entries.length === 0 ? null : clampIndex(index, entries.length - 1);
    if (selected === null) return;
    const chosen = entries[selected].element;
    chosen.classList.add('selected');
    chosen.scrollIntoView({ block: 'nearest' });
  }

  function pick(target: HTMLElement | null): void {
    const index = drawn().findIndex((entry) => entry.element === target);
    select(index === -1 ? null : index);
    if (target === null || index !== -1) return;
    selectedRow = target;
    target.classList.add('selected');
    target.scrollIntoView({ block: 'nearest' });
  }

  return {
    index: () => selected,
    row,
    select,
    pick,
    walk(step) {
      const shown = rows();
      pick(shown[walkTo(shown.length, shown.findIndex((each) => each === row()), step) ?? -1] ?? null);
    },
    shift(added, taken) {
      if (selected === null) return;
      const entries = drawn();
      selected = placeAfter(selected, added, taken, entries.length);
      entries[selected ?? -1]?.element.classList.add('selected');
    },
    forget() {
      selected = null;
      selectedRow = null;
    },
    // The copy key presses the same button a click on the block does, so the tick shows which block was
    // copied. Each paste key walks its own button.
    press(command) {
      if (selected === null) {
        if (selectedRow) onNotice(NONE[command]);
        return;
      }
      const targets = targetsIn(drawn()[selected].element, command);
      pressed[command] = pressNext(targets, selected, pressed[command] ?? null, () => onNotice(NONE[command]));
    },
  };
}

export type SheetCommand = Extract<PressCommand, 'copy' | 'image'>;

const NONE_IN_SHEET: Record<SheetCommand, string> = {
  'copy': 'This conversation has no block to copy. A tool call or message shows its blocks once unfolded.',
  'image': 'This conversation has no diagram, image or PDF to show. A tool call or message shows its pictures once unfolded.',
};

export type SheetWalk = {
  // The selection moved: the next press starts from the top.
  restart(): void;
  // Presses the next target in the selected entry, or in the whole sheet with none selected.
  press(command: SheetCommand, sheet: HTMLElement, entry: HTMLElement | null): void;
};

// The image and copy keys in a subagent's sheet. The sheet grows while the agent works and its diagrams
// come late, so the walk goes on from the target itself; the place is for one that was drawn again since.
export function createSheetWalk(onNotice: (message: string) => void): SheetWalk {
  let walked: Partial<Record<SheetCommand, { target: HTMLElement; place: number }>> = {};
  return {
    restart() { walked = {}; },
    press(command, sheet, entry) {
      const targets = targetsIn(entry ?? sheet, command);
      const last = walked[command];
      const found = last ? targets.indexOf(last.target) : -1;
      const place = nextInEntry(last ? { entry: 0, place: found === -1 ? last.place : found } : null, 0, targets.length);
      if (place === null) return onNotice((entry ? NONE : NONE_IN_SHEET)[command]);
      const target = targets[place];
      walked[command] = { target, place };
      // The block, then its button, which is what shows the tick when the block is taller than the sheet.
      if (command === 'copy') target.parentElement?.scrollIntoView({ block: 'nearest' });
      target.scrollIntoView({ block: 'nearest' });
      target.click();
    },
  };
}
