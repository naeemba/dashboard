import type { Settings } from '../../shared/settings/settings';
import { publishAppearance } from './appearance';
import { restylePanes } from './page';

// The theme or the font a list on the settings screen is trying on, empty while none is open. Laid over the
// live settings at every repaint, so a change to settings.json meanwhile does not paint it away.
export type TriedLook = Partial<Pick<Settings, 'theme' | 'font'>>;
let tried: TriedLook = {};

// What a pane is built from too, so one that opens while the list is up matches the rest of the app.
export function paintedSettings(settings: Settings): Settings {
  return { ...settings, ...tried };
}

// Every colour goes out twice: as a CSS custom property, which index.css styles the chrome from, and
// into every pane's own palette. Both have to move together or the board sits on one background while
// the shell beside it sits on another.
export function paintColours(settings: Settings): void {
  const painted = paintedSettings(settings);
  publishAppearance(painted);
  restylePanes(painted);
}

// Nothing is saved, and nothing measured again: a font's cells may differ, and measuring would resize
// every shell and agent at each step down the list. The save does it once, and so does
// the end of the trying (`refit`): the window resized meanwhile measured the panes in the font tried.
export function tryLook(look: TriedLook, settings: Settings, refit: () => void): void {
  tried = look;
  paintColours(settings);
  if (Object.keys(look).length === 0) refit();
}
