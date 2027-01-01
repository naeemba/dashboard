import type { Board } from '../../shared/board/board';
import type { IconName } from '../app/icons';
import { searchOverlay } from '../app/overlay';
import { baseIconButton } from '../parts/button';
import { exampleRows } from './column-examples';
import { addRefusal, formRefusal } from '../../shared/board/column-draft';
import { openColumnForm, type ColumnFormPorts } from './column-form-view';

export type ColumnSetupPorts = ColumnFormPorts & {
  // Whether the board takes nothing now, having said why when that lasts.
  refuses(): boolean;
  selected(): number;
  // The selection taken to that column and drawn there.
  select(column: number): void;
  // `act` once a press that began on what `key` names comes up on it.
  onRelease(target: HTMLElement, key: string, act: () => void): void;
  binding(actionName: string): string;
};

// What the board's columns are set up with: the form, and the buttons that open it.
export function createColumnSetup(ports: ColumnSetupPorts) {
  const open = (index: number): void => openColumnForm(ports, index);

  // From one of the examples, chosen first: each fills in a form nobody has typed in yet.
  async function add(): Promise<void> {
    const refusal = addRefusal(ports.board(), ports.isProjectBoard);
    if (refusal !== null) return ports.onNotice(refusal);
    const example = await searchOverlay({
      name: 'column-examples', placeholder: 'Start the new column from', rows: exampleRows, empty: 'No example matches.', glyph: () => 'board', preview: true,
    });
    if (example === undefined) return ports.focus();
    openColumnForm(ports, ports.selected(), example);
  }

  // The gear on a column's heading, or null for a column with no form. The selection goes to that column first,
  // as with a click on a card. It acts as the button comes up, as a card does and for the same reason.
  function gear(board: Board, index: number): HTMLButtonElement | null {
    if (formRefusal(board, index, ports.isProjectBoard) !== null) return null;
    const { name } = board.columns[index];
    const press = (): void => {
      if (ports.refuses()) return;
      ports.select(index);
      open(index);
    };
    return setupButton('board-column-settings', 'settings', `Settings of ${name} (${ports.binding('board-column')})`, `gear of ${name}`, press);
  }

  // After the last column, or null on a board that takes none.
  function addButton(board: Board): HTMLButtonElement | null {
    if (addRefusal(board, ports.isProjectBoard) !== null) return null;
    return setupButton('board-column-add', 'add', `Add a column (${ports.binding('board-column-add')})`, 'new column', () => { if (!ports.refuses()) void add(); });
  }

  function setupButton(className: string, glyph: IconName, text: string, key: string, press: () => void): HTMLButtonElement {
    // A click with no press behind it is the keyboard's.
    const button = baseIconButton({ text, glyph, kind: 'bare', onPress: (event) => { if (event.detail === 0) press(); } });
    button.classList.add(className);
    ports.onRelease(button, key, press);
    return button;
  }

  return { open, add: () => void add(), gear, addButton };
}
