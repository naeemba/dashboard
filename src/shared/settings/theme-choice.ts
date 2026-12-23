import { THEMES, type BuiltInTheme } from '../app/themes';
import type { Settings } from './settings';

// settings.json names a built-in theme by its id (`"theme": "catppuccin-mocha"`) or holds a colour map
// of its own, laid over the shipped theme. Settings carry the colours either way, so every painter reads
// one shape; the name is worked back out of them, never kept beside them, so a file that changes under
// the app (adoptedSettings parses the live copy again) cannot leave a name and colours that disagree.

// A built-in theme's colours by id, a copy, so a colour row edited afterwards changes no table entry.
// Undefined for a name that is not one, `"dark"` say, which the caller reads as no theme named.
export function namedThemeColours(id: string): Record<string, string> | undefined {
  const theme = THEMES.find((each) => each.id === id);
  return theme === undefined ? undefined : { ...theme.colours };
}

// The built-in theme these colours are, every one of them; undefined for any other map, which the
// settings screen calls Custom.
export function builtInThemeOf(colours: Record<string, string>): BuiltInTheme | undefined {
  return THEMES.find((theme) => Object.entries(theme.colours).every(([name, value]) => colours[name]?.toLowerCase() === value));
}

export function themeLabel(colours: Record<string, string>): string {
  return builtInThemeOf(colours)?.name ?? 'Custom';
}

// What the save writes under `theme`: a built-in's id, else the colours, which withoutShipped thins to
// the ones that differ from the shipped theme. The shipped theme is the colours too, so choosing it
// writes nothing and the next build's default is the one read.
export function storedTheme(colours: Record<string, string>): string | Record<string, string> {
  const theme = builtInThemeOf(colours);
  return theme === undefined || theme === THEMES[0] ? colours : theme.id;
}

// The settings in a built-in theme, the theme list trying one on or keeping it; the settings as they
// are when there is none, a list that matched nothing or one closed without a choice.
export function withTheme(settings: Settings, theme: BuiltInTheme | undefined): Settings {
  return theme === undefined ? settings : { ...settings, theme: { ...theme.colours } };
}
