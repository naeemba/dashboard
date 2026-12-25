import { expect, it, vi } from 'vitest';
import { defaultSettings, type Settings } from '../../shared/settings/settings';
import { paintColours, paintedSettings, tryLook } from './painted-theme';

// The real painters need a browser: one writes CSS properties, the other restyles terminals.
const painted = vi.hoisted(() => ({ chrome: [] as string[], panes: [] as string[] }));
vi.mock('./appearance', () => ({
  publishAppearance: (settings: Settings) => painted.chrome.push(settings.theme.background),
}));
vi.mock('./page', () => ({
  restylePanes: (settings: Settings) => painted.panes.push(settings.theme.background),
}));

const refit = vi.fn<() => void>();

it('keeps a tried theme painted over a settings change until the list closes', () => {
  const settings = defaultSettings(false);
  tryLook({ theme: { ...settings.theme, background: '#ffffff' } }, settings, refit);
  paintColours({ ...settings, zoom: 1.2 });
  tryLook({}, settings, refit);
  const expected = ['#ffffff', '#ffffff', settings.theme.background];
  expect(painted).toEqual({ chrome: expected, panes: expected });
});

it('hands a pane that opens while the list is up the tried theme, and the saved one after', () => {
  const settings = defaultSettings(false);
  const tried = { ...settings.theme, background: '#ffffff' };
  tryLook({ theme: tried }, settings, refit);
  expect(paintedSettings(settings)).toEqual({ ...settings, theme: tried });
  tryLook({}, settings, refit);
  expect(paintedSettings(settings)).toEqual(settings);
});

it('tries a font the same way, the theme left alone', () => {
  const settings = defaultSettings(false);
  const font = { ...settings.font, name: 'Menlo' };
  refit.mockClear();
  tryLook({ font }, settings, refit);
  expect(refit).not.toHaveBeenCalled();
  expect(paintedSettings(settings)).toEqual({ ...settings, font });
  tryLook({}, settings, refit);
  expect(paintedSettings(settings)).toEqual(settings);
  // A resize while it was tried measured the panes in it.
  expect(refit).toHaveBeenCalledOnce();
});
