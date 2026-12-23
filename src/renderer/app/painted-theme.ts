import type { Settings } from '../../shared/settings/settings';
import { publishAppearance } from './appearance';
import { restylePanes } from './page';

// The theme the settings screen's list is trying on, null while it is closed. Laid over the live settings
// at every repaint, so a change to settings.json meanwhile does not paint it away.
let triedTheme: Settings['theme'] | null = null;

export function paintColours(settings: Settings): void {
  const painted = { ...settings, theme: triedTheme ?? settings.theme };
  publishAppearance(painted);
  restylePanes(painted);
}

// Nothing is saved, and nothing measured again: only the colours differ.
export function tryTheme(theme: Settings['theme'] | null, settings: Settings): void {
  triedTheme = theme;
  paintColours(settings);
}
