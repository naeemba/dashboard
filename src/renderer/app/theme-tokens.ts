// The text and surface colours every screen outside a terminal is drawn from, worked out of the theme's
// background and foreground alone. The named palette is a terminal's: its black, white and brightWhite
// sit wherever the theme's author put them, so a surface painted in black or a title in brightWhite
// reads under the shipped theme (black darker than the background) and not under Catppuccin Mocha,
// whose black is lighter than its background and whose brightWhite is dimmer than its white. Mixed
// from the two colours a theme always keeps apart, they keep their contrast under any theme.
// readabilityFailures is the check; theme-tokens.test.ts runs it over the shipped theme and Mocha.

type Rgb = [number, number, number];

function channels(hex: string): Rgb {
  return [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16)) as Rgb;
}

// What `color-mix(in srgb, first <share>, second)` paints, for two opaque #rrggbb colours.
export function mix(first: string, second: string, share: number): string {
  const [a, b] = [channels(first), channels(second)];
  return `#${a.map((value, index) => Math.round(value * share + b[index] * (1 - share)).toString(16).padStart(2, '0')).join('')}`;
}

// WCAG 2's relative luminance and contrast ratio, 1 for the same colour up to 21 for black on white.
function luminance(hex: string): number {
  const [red, green, blue] = channels(hex).map((value) => {
    const fraction = value / 255;
    return fraction <= 0.03928 ? fraction / 12.92 : ((fraction + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

export function contrastRatio(first: string, second: string): number {
  const [lighter, darker] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
}

// Each published as a CSS custom property of the same name (appearance.ts).
export function themeTokens(theme: Record<string, string>): Record<string, string> {
  const { background, foreground } = theme;
  const sunken = mix(background, '#000000', 0.75);
  return {
    // Titles, a selected row's name, a keycap: the theme's own foreground.
    'text-strong': foreground,
    // Body text, a step down from it.
    text: mix(foreground, background, 0.82),
    // Hints, labels, counts.
    muted: mix(foreground, background, 0.6),
    // The title and status bars, code blocks: a step darker than the page.
    'surface-sunken': sunken,
    // A card, a keycap: a step lighter.
    'surface-raised': mix(foreground, background, 0.06),
    // A dialog or a menu over the page.
    'surface-overlay': mix(foreground, sunken, 0.04),
  };
}

// WCAG AA: 4.5 for body text, 3 for muted text, which is never the only way a thing is told apart.
const MINIMUM: Record<string, number> = { 'text-strong': 4.5, text: 4.5, muted: 3 };

// Every text token on every surface that falls short of its minimum, as `muted on surface-raised 2.8`.
export function readabilityFailures(theme: Record<string, string>): string[] {
  const tokens: Record<string, string> = { ...themeTokens(theme), background: theme.background };
  const surfaces = ['background', 'surface-sunken', 'surface-raised', 'surface-overlay'];
  return Object.entries(MINIMUM).flatMap(([text, minimum]) => surfaces
    .map((surface) => ({ surface, ratio: contrastRatio(tokens[text], tokens[surface]) }))
    .filter(({ ratio }) => ratio < minimum)
    .map(({ surface, ratio }) => `${text} on ${surface} ${ratio.toFixed(2)}`));
}
