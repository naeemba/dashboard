import type { SettingsRow } from './settings-rows';

// How the settings screen's rows are drawn, apart from what they do: settings-view.ts keeps the arrows, the
// clicks, the box and the writes, and asks a look what to draw. One look per value of `appearance.v3`
// (conventions-decision-1), so both answer the same keys. The sections, the headings and the notes are the
// same elements in either.

export type RowState = {
  isSelected: boolean;
  // Waiting for the key to bind.
  isArmed: boolean;
  // The default of a row that is not as shipped, or null.
  usual: string | null;
};

// `value` is where the row's own box opens, in place of what is in it.
export type DrawnRow = { element: HTMLElement; value: HTMLElement };

export type SettingsLook = {
  row(row: SettingsRow, state: RowState): DrawnRow;
  // The rows of one group, under its heading.
  list(title: string, rows: HTMLElement[]): HTMLElement;
  // The class of the box a value is typed into.
  boxClass: string;
  // A button under a row's box, beside the key that does the same.
  editButton(key: string, label: string, onPress: () => void): HTMLButtonElement;
};
