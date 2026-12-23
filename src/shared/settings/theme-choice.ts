import { THEMES, type BuiltInTheme } from '../app/themes';

// settings.json names a built-in theme by its id (`"theme": "catppuccin-mocha"`) or holds a colour map
// of its own, laid over the shipped theme. Settings carry the colours either way, so every painter reads
// one shape; the name is worked back out of them, never kept beside them, so a file that changes under
// the app (adoptedSettings parses the live copy again) cannot leave a name and colours that disagree.

// A built-in theme's colours by id. Undefined for a name that is not one, `"dark"` say,
// which the caller reads as no theme named.
export function namedThemeColours(id: string): Record<string, string> | undefined {
  return THEMES.find((theme) => theme.id === id)?.colours;
}

// The built-in theme these colours are, every one of them; undefined for any other map, which the
// settings screen calls Custom.
export function builtInThemeOf(colours: Record<string, string>): BuiltInTheme | undefined {
  return THEMES.find((theme) => Object.entries(theme.colours).every(([name, value]) => colours[name]?.toLowerCase() === value));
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

// The theme of a look nobody chose a theme for: v3 opens on Near Black, today's look on Default.
export function shippedTheme(v3: boolean): BuiltInTheme {
  return (v3 ? THEMES.find((theme) => theme.id === 'near-black') : undefined) ?? THEMES[0];
}

// What the save writes under `theme`: a built-in's id, else the colours, which withoutShipped thins to
// the ones that differ from Default. The look's own theme is an empty map, so the next build's default
// is the one read, and turning `appearance.v3` over in the file brings that look's theme with it.
export function storedTheme(colours: Record<string, string>, v3: boolean): string | Record<string, string> {
  const theme = builtInThemeOf(colours);
  if (theme === undefined) return colours;
  return theme === shippedTheme(v3) ? {} : theme.id;
}
