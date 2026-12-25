import type { EditBox } from '../app/carried-edit';
import { isModified } from '../keys/shortcuts';

// The box a text is typed into in place. One line ends on Enter or Escape; many lines take Enter as a
// newline, so there Escape alone commits. `isOpen` says whether this box is still the one being
// edited, so a blur after it was already committed does not commit it twice.
export function textEditor({ className, value, placeholder, multiline, commit, isOpen }: {
  className: string; value: string; placeholder: string; multiline: boolean;
  // `goingTo` is what the keyboard went to, for a box that was left; null for one a key ended.
  commit: (value: string, goingTo: EventTarget | null) => void; isOpen: () => boolean;
}): EditBox {
  const input: EditBox = multiline ? document.createElement('textarea') : document.createElement('input');
  input.className = className;
  input.value = value;
  input.placeholder = placeholder;
  // A text typed in Persian turns the box round as you type.
  input.dir = 'auto';
  // onkeydown rather than addEventListener: both tags declare it as taking a KeyboardEvent, which the
  // union of the two does not do for the listener overloads.
  input.onkeydown = (event) => {
    // Returning without preventDefault, so Cmd+A and Cmd+V still do what they do in any text box.
    if (isModified(event)) return;
    if (event.key !== 'Escape' && (multiline || event.key !== 'Enter')) return;
    event.preventDefault();
    commit(input.value, null);
  };
  input.onblur = (event) => {
    if (isOpen()) commit(input.value, event.relatedTarget);
  };
  return input;
}
