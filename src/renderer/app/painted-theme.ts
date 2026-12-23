import type { Settings } from '../../shared/settings/settings';
import { publishAppearance } from './appearance';
import { restylePanes } from './page';

// The theme the settings screen's list is trying on, null while it is closed. Laid over the live settings
// at every repaint, so a change to settings.json meanwhile does not paint it away.
let triedTheme: Settings['theme'] | null = null;

// What a pane is built from too, so one that opens while the list is up matches the rest of the app.
export function paintedSettings(settings: Settings): Settings {
  return { ...settings, theme: triedTheme ?? settings.theme };
}

export function paintColours(settings: Settings): void {
  const painted = paintedSettings(settings);
  publishAppearance(painted);
  restylePanes(painted);
}

// Nothing is saved, and nothing measured again: only the colours differ.
export function tryTheme(theme: Settings['theme'] | null, settings: Settings): void {
  triedTheme = theme;
  paintColours(settings);
}
