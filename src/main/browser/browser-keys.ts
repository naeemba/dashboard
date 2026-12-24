import type { KeyInput } from '../../shared/keys/binding';
import { mapShortcut } from '../../shared/keys/lookup';
import { MANAGER_BROWSER_PATH, MANAGER_PROJECT } from '../../shared/manager/manager';
import type { Settings } from '../../shared/settings/settings';

// A key as Electron reports one pressed inside a web contents (its before-input-event).
export type PageKey = {
  type: string; key: string; code: string; shift: boolean; control: boolean; alt: boolean; meta: boolean;
};

// Whether a key pressed inside the browser view leaves the page for the window, and as what. A web
// page has the keyboard to itself, so the window hears nothing it is not handed. It is handed exactly
// what the window's own lookup would act on in browser mode, asked of that same lookup: the global
// keys, the browser screen's, and on the manager's own browser the keys along its strip. The browser mode key passes through to the page, as every mode key
// does in its own mode (keys-rule-1). Null is the page's key.
export function leavingKey(input: PageKey, keys: Settings['keys'], project: string): KeyInput | null {
  if (input.type !== 'keyDown') return null;
  const key = keyInput(input);
  const onManagerPage = project === MANAGER_BROWSER_PATH;
  const screen = { keys, mode: 'browser', onManagerPage, project: onManagerPage ? MANAGER_PROJECT.path : project, chatFocused: false, inkShowing: false, boxTyping: false } as const;
  return mapShortcut(key, screen) === null ? null : key;
}

export function keyInput(input: PageKey): KeyInput {
  return { key: input.key, code: input.code, shiftKey: input.shift, ctrlKey: input.control, altKey: input.alt, metaKey: input.meta };
}
