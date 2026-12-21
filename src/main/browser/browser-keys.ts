import type { KeyInput } from '../../shared/keys/binding';
import { mapShortcut } from '../../shared/keys/lookup';
import type { Settings } from '../../shared/settings/settings';

// A key as Electron reports one pressed inside a web contents (its before-input-event).
export type PageKey = {
  type: string; key: string; code: string; shift: boolean; control: boolean; alt: boolean; meta: boolean;
};

// Whether a key pressed inside the browser view leaves the page for the window, and as what. A web
// page has the keyboard to itself, so the window hears nothing it is not handed. It is handed exactly
// what the window's own lookup would act on in browser mode, asked of that same lookup: the global
// keys and the browser screen's. The browser mode key passes through to the page, as every mode key
// does in its own mode (keys-rule-1). Null is the page's key.
export function leavingKey(input: PageKey, keys: Settings['keys']): KeyInput | null {
  if (input.type !== 'keyDown') return null;
  const key = keyInput(input);
  return mapShortcut(key, keys, 'browser') === null ? null : key;
}

// Whether a key pressed inside a PDF's frame is a Files tab key, which the window acts on when the PDF
// is in a Files tab (app-window.ts). Only those: any other key taken off the frame would be lost to
// the PDF viewer, which hears Ctrl+F and the rest as its own, here and on the sheet over the page.
export function framedTabKey(input: PageKey, keys: Settings['keys']): KeyInput | null {
  if (input.type !== 'keyDown') return null;
  const key = keyInput(input);
  return mapShortcut(key, keys, 'files')?.kind === 'files' ? key : null;
}

function keyInput(input: PageKey): KeyInput {
  return { key: input.key, code: input.code, shiftKey: input.shift, ctrlKey: input.control, altKey: input.alt, metaKey: input.meta };
}
