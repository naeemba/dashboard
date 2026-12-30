import type { Board } from '../../shared/board/board';
import { iconOnlyButton } from '../app/icons';
import { formRefusal } from './column-form';
import { openColumnForm, type ColumnFormPorts } from './column-form-view';

export type ColumnSetupPorts = ColumnFormPorts & {
  // Whether the board takes nothing now, having said why when that lasts.
  refuses(): boolean;
  // The selection taken to that column and drawn there.
  select(column: number): void;
  // `act` once a press that began on what `key` names comes up on it.
  onRelease(target: HTMLElement, key: string, act: () => void): void;
  // The key an action has in the settings.
  binding(actionName: string): string;
};

// What the board's columns are set up with: the form, and the buttons that open it.
export function createColumnSetup(ports: ColumnSetupPorts) {
  const open = (index: number): void => openColumnForm(ports, index);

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
    // A click with no press behind it is the keyboard's.
    const button = iconOnlyButton('board-column-settings', 'settings', `Settings of ${name} (${ports.binding('board-column')})`, (event) => { if (event.detail === 0) press(); });
    ports.onRelease(button, `gear of ${name}`, press);
    return button;
  }

  return { open, gear };
}
