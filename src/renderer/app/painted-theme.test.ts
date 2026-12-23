import { expect, it, vi } from 'vitest';
import { defaultSettings, type Settings } from '../../shared/settings/settings';
import { paintColours, tryTheme } from './painted-theme';

// The real painters need a browser: one writes CSS properties, the other restyles terminals.
const painted = vi.hoisted(() => ({ chrome: [] as string[], panes: [] as string[] }));
vi.mock('./appearance', () => ({
  publishAppearance: (settings: Settings) => painted.chrome.push(settings.theme.background),
}));
vi.mock('./page', () => ({
  restylePanes: (settings: Settings) => painted.panes.push(settings.theme.background),
}));

it('keeps a tried theme painted over a settings change until the list closes', () => {
  const settings = defaultSettings(false);
  tryTheme({ ...settings.theme, background: '#ffffff' }, settings);
  paintColours({ ...settings, zoom: 1.2 });
  tryTheme(null, settings);
  const expected = ['#ffffff', '#ffffff', settings.theme.background];
  expect(painted).toEqual({ chrome: expected, panes: expected });
});
