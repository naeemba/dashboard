import { THEME } from '../app/theme';
import { NEAR_BLACK, THEMES, type BuiltInTheme } from '../app/themes';

// settings.json names a built-in theme by its id (`"theme": "catppuccin-mocha"`) or holds a colour map
// of its own, laid over Default. Settings carry the colours either way, so every painter reads
// one shape; the name is worked back out of them, never kept beside them, so a file that changes under
// the app (adoptedSettings parses the live copy again) cannot leave a name and colours that disagree.

// A built-in theme's colours by id. Undefined for a name that is not one, `"dark"` say,
// which the caller reads as no theme named.
export function namedThemeColours(id: string): Record<string, string> | undefined {
  return THEMES.find((theme) => theme.id === id)?.colours;
}

function shareMatching(theme: BuiltInTheme, colours: Record<string, string>): number {
  const entries = Object.entries(theme.colours);
  return entries.filter(([name, value]) => colours[name]?.toLowerCase() === value).length / entries.length;
}

// The built-in theme these colours are, every one of them; undefined for any other map, which the
// settings screen calls Custom.
export function builtInThemeOf(colours: Record<string, string>): BuiltInTheme | undefined {
  return THEMES.find((theme) => shareMatching(theme, colours) === 1);
}

// The colours an edited map goes back to. The file does not name the theme a map started from, so it is the
// built-in most of the colours still match. More than half, or a map of your own that shares one
// `#ffffff` with a theme would be taken for it.
export function startingColours(colours: Record<string, string>): Record<string, string> {
  return THEMES.find((theme) => shareMatching(theme, colours) > 0.5)?.colours ?? THEME;
}

export type ThemeChoice = { name: string; colours: Record<string, string> };

// What the theme list offers, and which of it is on now. A custom map gets a row while it is on: the
// list opens on that row, so Enter straight away keeps colours that no other row could give back.
export function themeChoices(colours: Record<string, string>): { on: ThemeChoice; choices: readonly ThemeChoice[] } {
  const builtIn = builtInThemeOf(colours);
  if (builtIn !== undefined) return { on: builtIn, choices: THEMES };
  const custom = { name: 'Custom', colours };
  return { on: custom, choices: [custom, ...THEMES] };
}

export function themeLabel(colours: Record<string, string>): string {
  return themeChoices(colours).on.name;
}

// What the save writes under `theme`: a built-in's id, else the colours, which withoutShipped thins to
// the ones that differ from Default. Near Black, the theme the app ships with, is an empty map, so the
// next build's default is the one read.
export function storedTheme(colours: Record<string, string>): string | Record<string, string> {
  const theme = builtInThemeOf(colours);
  if (theme === undefined) return colours;
  return theme === NEAR_BLACK ? {} : theme.id;
}
