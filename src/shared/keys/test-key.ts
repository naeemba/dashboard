import type { Settings } from '../settings/settings';
import type { KeyInput } from './binding';
import type { KeyScreen } from './lookup';

// A keystroke for the tests: name the parts you are pressing, everything else is up. Only the test files
// import this — spelling out all six fields at every call site is the thing it exists to avoid.
export function key(overrides: Partial<KeyInput>): KeyInput {
  return { key: '', code: '', shiftKey: false, metaKey: false, ctrlKey: false, altKey: false, ...overrides };
}

// The screen it is pressed on: a project's terminals, with a shell at the keyboard, unless named otherwise.
export function keyScreen(keys: Settings['keys'], overrides: Partial<Omit<KeyScreen, 'keys'>> = {}): KeyScreen {
  return { keys, mode: 'terminals', onManagerPage: false, project: null, chatFocused: false, mainFocused: false, agentLacks: null, inkShowing: false, panelFocused: false, diffFocused: false, boxTyping: false, ...overrides };
}
