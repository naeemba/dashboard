import { describe, expect, it, vi } from 'vitest';
import { THEME } from '../app/theme';
import { THEMES, type BuiltInTheme } from '../app/themes';
import { builtInThemeOf, namedThemeColours, startingColours, storedTheme, themeChoices, themeLabel } from './theme-choice';
import { defaultSettings, isHexColor, parseSettings, resetAll } from './settings';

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

  it('starts a map that shares one colour with a theme from Default', () => {
    const own = Object.fromEntries(Object.keys(THEME).map((name) => [name, '#123456']));
    expect(startingColours({ ...own, brightWhite: '#ffffff' })).toEqual(THEME);
  });

  it('starts a map that still has more than half of a theme\'s colours from that theme', () => {
    const nearBlack = namedThemeColours('near-black')!;
    const changed = Object.fromEntries(Object.keys(nearBlack).slice(0, 10).map((name) => [name, '#123456']));
    expect(startingColours({ ...nearBlack, ...changed })).toEqual(nearBlack);
  });

  it('stores a built-in by its id, Near Black as an empty map and a custom map as colours', () => {
    expect(storedTheme(namedThemeColours('solarized-dark')!)).toBe('solarized-dark');
    const custom = { ...THEME, red: '#ff0000' };
    expect(storedTheme(custom)).toBe(custom);
    expect(storedTheme(namedThemeColours('near-black')!)).toEqual({});
    expect(storedTheme({ ...THEME })).toBe('default');
  });

  it('opens a file the same whatever its leftover appearance.v3 says: Near Black, or the theme it chose', () => {
    for (const leftover of [{}, { appearance: { v3: false } }, { appearance: { v3: true } }]) {
      const opened = (theme?: unknown) => parseSettings({ ...leftover, theme }, true);
      for (const nothing of [undefined, {}, 'dark']) expect(opened(nothing)).toEqual(defaultSettings(true));
      expect(themeLabel(opened().theme)).toBe('Near Black');
      expect(opened('default').theme).toEqual({ ...THEME });
      expect(opened('one-light').theme).toEqual(namedThemeColours('one-light'));
      expect(opened({ red: '#ff0000' }).theme).toEqual({ ...THEME, red: '#ff0000' });
    }
  });

  it('goes back to Near Black with everything reset', () => {
    expect(themeLabel(resetAll(parseSettings({ theme: 'default' }, true), true).theme)).toBe('Near Black');
  });

  // adoptedSettings compares two parses as text, so another order reads as a change to the file.
  it('parses a name into the shipped order of colours, whatever order its row is in', () => {
    const { theme } = parseSettings({ theme: 'backwards' }, true);
    expect(theme.red).toBe('#ff0000');
    expect(Object.keys(theme)).toEqual(Object.keys(THEME));
  });

  it('parses a name and a hand-written map', () => {
    const mocha = parseSettings({ theme: 'catppuccin-mocha' }, true);
    expect(builtInThemeOf(mocha.theme)?.id).toBe('catppuccin-mocha');
    // The live copy parsed again, as adoptedSettings does, is the same theme.
    expect(parseSettings(mocha, true)).toEqual(mocha);
    const custom = parseSettings({ theme: { background: '#000000' } }, true);
    expect(custom.theme).toEqual({ ...THEME, background: '#000000' });
    expect(themeLabel(custom.theme)).toBe('Custom');
  });
});
