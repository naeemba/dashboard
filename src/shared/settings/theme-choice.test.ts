import { describe, expect, it, vi } from 'vitest';
import { THEME } from '../app/theme';
import { THEMES, type BuiltInTheme } from '../app/themes';
import { builtInThemeOf, namedThemeColours, shippedTheme, storedTheme, themeChoices, themeLabel } from './theme-choice';
import { isHexColor, parseSettings } from './settings';

// A row whose colours are listed in another order than the shipped theme's.
vi.mock('../app/themes', async (original) => {
  const themes = await original<{ THEMES: BuiltInTheme[] }>();
  const shipped = themes.THEMES;
  const colours = Object.fromEntries(Object.entries(shipped[1].colours).reverse());
  return { ...themes, THEMES: [...shipped, { id: 'backwards', name: 'Backwards', colours: { ...colours, red: '#ff0000' } }] };
});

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
    expect(on.colours).toEqual(custom);
  });

  it('stores a built-in by its id, the look\'s own theme as an empty map and a custom map as colours', () => {
    expect(storedTheme(namedThemeColours('solarized-dark')!, false)).toBe('solarized-dark');
    const custom = { ...THEME, red: '#ff0000' };
    expect(storedTheme(custom, false)).toBe(custom);
    expect(storedTheme({ ...THEME }, false)).toEqual({});
    expect(storedTheme(namedThemeColours('near-black')!, false)).toBe('near-black');
    expect(storedTheme(namedThemeColours('near-black')!, true)).toEqual({});
    expect(storedTheme({ ...THEME }, true)).toBe('default');
  });

  it('reads no theme as the look\'s own, and keeps a chosen one whatever the look', () => {
    const themeOf = (theme: unknown, v3: boolean) => parseSettings({ theme, appearance: { v3 } }, true).theme;
    for (const nothing of [undefined, {}, 'dark']) {
      expect(themeOf(nothing, false)).toEqual({ ...THEME });
      expect(themeOf(nothing, true)).toEqual(namedThemeColours('near-black'));
    }
    expect(themeOf('default', true)).toEqual({ ...THEME });
    expect(themeOf('one-light', true)).toEqual(namedThemeColours('one-light'));
    expect(themeOf({ red: '#ff0000' }, true)).toEqual({ ...THEME, red: '#ff0000' });
    expect(shippedTheme(true).id).toBe('near-black');
  });

  // adoptedSettings compares two parses as text, so another order reads as a change to the file.
  it('parses a name into the shipped order of colours, whatever order its row is in', () => {
    const { theme } = parseSettings({ theme: 'backwards' }, true);
    expect(theme.red).toBe('#ff0000');
    expect(Object.keys(theme)).toEqual(Object.keys(THEME));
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
