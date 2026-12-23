import { describe, expect, it } from 'vitest';
import { THEME } from '../app/theme';
import { THEMES } from '../app/themes';
import { builtInThemeOf, namedThemeColours, storedTheme, themeChoices, themeLabel, withTheme } from './theme-choice';
import { isHexColor, parseSettings } from './settings';

describe('theme choice', () => {
  it('gives every built-in every colour the shipped theme has, each as #rrggbb', () => {
    for (const theme of THEMES) {
      expect(Object.keys(theme.colours).sort()).toEqual(Object.keys(THEME).sort());
      expect(Object.values(theme.colours).filter((value) => !isHexColor(value))).toEqual([]);
    }
    expect(new Set(THEMES.map((theme) => theme.id)).size).toBe(THEMES.length);
  });

  it('reads a built-in\'s name as its colours, and an unknown name as none', () => {
    expect(namedThemeColours('github-dark')?.background).toBe('#0d1117');
    expect(namedThemeColours('dark')).toBeUndefined();
  });

  it('names the colours of a built-in, whatever their case, and any other map Custom', () => {
    const latte = namedThemeColours('catppuccin-latte')!;
    expect(themeLabel(latte)).toBe('Catppuccin Latte');
    expect(themeLabel({ ...latte, background: latte.background.toUpperCase() })).toBe('Catppuccin Latte');
    expect(themeLabel({ ...latte, red: '#ff0000' })).toBe('Custom');
    expect(themeLabel({ ...THEME })).toBe('Default');
  });

  it('lists the built-ins, with a custom map first and on while it is the theme', () => {
    const latte = themeChoices(namedThemeColours('catppuccin-latte')!);
    expect(latte.on.name).toBe('Catppuccin Latte');
    expect(latte.choices).toEqual(THEMES);

    const custom = { ...THEME, red: '#ff0000' };
    const { on, choices } = themeChoices(custom);
    expect(choices.map((choice) => choice.name)).toEqual(['Custom', ...THEMES.map((theme) => theme.name)]);
    // The list finds the row to open on by identity.
    expect(choices[0]).toBe(on);
    expect(withTheme(parseSettings({ theme: custom }, true), on).theme).toEqual(custom);
  });

  it('stores a built-in by its id, the shipped theme and a custom map as colours', () => {
    expect(storedTheme(namedThemeColours('solarized-dark')!)).toBe('solarized-dark');
    expect(storedTheme({ ...THEME })).toEqual({ ...THEME });
    const custom = { ...THEME, red: '#ff0000' };
    expect(storedTheme(custom)).toBe(custom);
  });

  it('puts a built-in theme on the settings, or leaves them as they are with none', () => {
    const settings = parseSettings({ font: { size: 15 } }, true);
    const dark = withTheme(settings, THEMES.find((theme) => theme.id === 'github-dark'));
    expect(themeLabel(dark.theme)).toBe('GitHub Dark');
    expect(dark.font.size).toBe(15);
    expect(withTheme(settings, undefined)).toBe(settings);
  });

  it('parses a name, a hand-written map and a name that is no theme', () => {
    const mocha = parseSettings({ theme: 'catppuccin-mocha' }, true);
    expect(builtInThemeOf(mocha.theme)?.id).toBe('catppuccin-mocha');
    // The live copy parsed again, as adoptedSettings does, is the same theme.
    expect(parseSettings(mocha, true)).toEqual(mocha);
    const custom = parseSettings({ theme: { background: '#000000' } }, true);
    expect(custom.theme).toEqual({ ...THEME, background: '#000000' });
    expect(themeLabel(custom.theme)).toBe('Custom');
    expect(parseSettings({ theme: 'dark' }, true).theme).toEqual({ ...THEME });
  });
});
