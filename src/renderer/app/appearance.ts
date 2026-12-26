import '@fontsource-variable/inter';
import '../parts/tokens.css';
import { isSeeThrough, type Settings } from '../../shared/settings/settings';
import { baseTokens, themeTokens } from './theme-tokens';

// Every colour as a CSS custom property, with the text and surface tokens worked out of them
// (theme-tokens.ts), which index.css styles the chrome from, and the window's opacity and zoom beside them.
// See-through, the root alone paints the background at that opacity and every layer that repaints
// the same colour paints nothing, so the desktop shows through once, not through a stack of layers
// each thickening it (`see-through` in index.css).
export function publishAppearance(settings: Settings): void {
  const root = document.documentElement;
  const colours = { ...settings.theme, ...themeTokens(settings.theme), ...baseTokens(settings.theme) };
  for (const [name, value] of Object.entries(colours)) root.style.setProperty(`--${name}`, value);
  root.style.setProperty('--window-opacity', String(settings.opacity));
  root.style.setProperty('--zoom', String(settings.zoom));
  root.classList.toggle('see-through', isSeeThrough(settings));
  // A screen moved to the v3 look styles itself under `html.v3`, so with the setting off nothing changes.
  root.classList.toggle('v3', settings.appearance.v3);
}

// Which look a screen that draws the two differently opens in.
export const isNewLook = (): boolean => document.documentElement.classList.contains('v3');
