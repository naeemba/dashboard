// How a form's rows are drawn, apart from what they do: the settings screen's and a board column's. One look
// per value of `appearance.v3` (conventions-decision-1), so both answer the same keys.

// What the v3 look draws at a row's end, by what Enter does on the row: turns it over, lists its values, takes a
// key or a typed value, or does the one thing it is for. A `text` is of many lines, so it is under the row's name,
// as wide as the row.
export type RowControl = 'switch' | 'list' | 'key' | 'value' | 'text' | 'copy' | 'open' | 'reset' | 'delete';

// A row as either look draws it. `text` is what it is set to, in words.
export type RowDrawing = {
  label: string;
  // The sentence under its name.
  about?: string;
  control: RowControl;
  text: string;
  // Of a value nobody gave, which `text` then says in words.
  isUnset?: boolean;
  // Of a switch.
  isOn?: boolean;
  // Of a key: null while it is unbound.
  binding?: string | null;
  // A colour drawn before the value.
  swatch?: string;
};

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
  row(row: RowDrawing, state: RowState): DrawnRow;
  list(title: string, rows: HTMLElement[]): HTMLElement;
  // The class of the box a value is typed into.
  boxClass: string;
  // A button beside the key that does the same, such as those under a row's box.
  editButton(key: string, label: string, onPress: () => void): HTMLButtonElement;
};
