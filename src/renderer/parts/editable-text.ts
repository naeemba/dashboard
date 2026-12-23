import { isModified } from '../keys/shortcuts';
import { textEditor } from './text-editor';

// A text that turns into its own box when pressed: a title (one line), a description (many). The box
// keeps the text's place and size, so nothing moves under the hand. How it ends is textEditor's:
// Enter or Escape for one line, Escape for many, and leaving the box commits either.
export function editableText({ label, text, placeholder, multiline = false, disabled = false, save }: {
  label: string; text: string; placeholder: string; multiline?: boolean; disabled?: boolean;
  // Given what was typed when it changed. Answers the text to show: the same, tidied, or the old one
  // for a change it refuses.
  save: (typed: string) => string;
}): HTMLElement {
  const host = document.createElement('div');
  host.className = 'base-text';
  host.classList.toggle('multiline', multiline);
  let editing = false;

  function rest(): HTMLButtonElement {
    const shown = document.createElement('button');
    shown.type = 'button';
    shown.className = 'base-text-rest';
    shown.disabled = disabled;
    shown.classList.toggle('unset', text === '');
    shown.dir = 'auto';
    shown.textContent = text === '' ? placeholder : text;
    shown.setAttribute('aria-label', `${label}: ${text === '' ? placeholder : text}`);
    shown.addEventListener('click', edit);
    host.replaceChildren(shown);
    return shown;
  }

  function edit(): void {
    editing = true;
    const box = textEditor({
      className: 'base-text-box', value: text, placeholder, multiline,
      commit: (typed) => {
        // Taking the box off the page blurs it, which would commit a second time.
        editing = false;
        const hadKeyboard = document.activeElement === box;
        if (typed !== text) text = save(typed);
        const shown = rest();
        // Left by a click elsewhere, the keyboard belongs where the click put it.
        if (hadKeyboard) shown.focus();
      },
      isOpen: () => editing,
    });
    box.setAttribute('aria-label', label);
    host.replaceChildren(box);
    box.focus();
    box.setSelectionRange(box.value.length, box.value.length);
  }

  // While the box is open its plain keys are its own: the arrows move the caret and Escape ends the
  // typing, not the dialog around it.
  host.addEventListener('keydown', (event) => {
    if (event.target instanceof HTMLButtonElement || isModified(event)) return;
    event.stopPropagation();
  });
  rest();
  return host;
}
