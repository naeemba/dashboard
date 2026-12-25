// Who has the keyboard once the terminal panel is hidden by its key (panes-decision-10): the element
// that had it when the panel was shown, a half-typed prompt's box among them; the page, when that one is
// gone or out of sight since; and nobody new when you had already clicked out of the panel, since the
// keyboard is then where you put it.
export type KeyboardAfter = 'element' | 'page' | 'unmoved';

export function keyboardAfterHide(panelHeldIt: boolean, elementStillShown: boolean): KeyboardAfter {
  if (!panelHeldIt) return 'unmoved';
  return elementStillShown ? 'element' : 'page';
}
