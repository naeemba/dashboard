// The text and surface colours every screen outside a terminal is drawn from, worked out of the theme's
// background and foreground alone. The named palette is a terminal's: its black, white and brightWhite
// sit wherever the theme's author put them, so a surface painted in black or a title in brightWhite
// reads under the shipped theme (black darker than the background) and not under Catppuccin Mocha,
// whose black is lighter than its background and whose brightWhite is dimmer than its white. Mixed
// from the two colours a theme always keeps apart, dark or light, and each text share stepped toward
// the foreground until it reads on every surface, they keep the contrast the theme has to give.
// readabilityFailures is the check; theme-tokens.test.ts runs it over dark, light and low-contrast
// themes.

type Rgb = [number, number, number];

function channels(hex: string): Rgb {
  return [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16)) as Rgb;
}

// What `color-mix(in srgb, first <share>, second)` paints, for two opaque #rrggbb colours.
export function mix(first: string, second: string, share: number): string {
  const [firstChannels, secondChannels] = [channels(first), channels(second)];
  return `#${firstChannels.map((value, index) => Math.round(value * share + secondChannels[index] * (1 - share)).toString(16).padStart(2, '0')).join('')}`;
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

// WCAG AA: 4.5 for body text, 3 for muted text, which is never the only way a thing is told apart.
const MINIMUM: Record<string, number> = { 'text-strong': 4.5, text: 4.5, muted: 3 };

// The share nearest `preferred`, walking toward `limit` in hundredths, at which `holds` passes;
// `limit` when none does.
function shareWhere(preferred: number, limit: number, holds: (share: number) => boolean): number {
  const step = limit > preferred ? 0.01 : -0.01;
  for (let share = preferred; (limit - share) / step > 0; share = Math.round((share + step) * 100) / 100) {
    if (holds(share)) return share;
  }
  return limit;
}

// Each published as a CSS custom property of the same name (appearance.ts).
export function themeTokens(theme: Record<string, string>): Record<string, string> {
  const { background, foreground } = theme;
  const readsOn = (surfaces: string[], colour: string, minimum: number) => surfaces.every((surface) => contrastRatio(colour, surface) >= minimum);
  // A step darker than the page: a quarter black on a dark theme, a few hundredths on a light one,
  // where a quarter turns a white page's bars and dialogs mid-grey.
  const dark = luminance(background) < luminance(foreground);
  const sunken = mix(background, '#000000', dark ? 0.75 : 0.95);
  // A step toward the foreground, smaller when the foreground has little contrast to give away. A
  // foreground already short of it on the page keeps the full step: shrinking it would buy nothing.
  const raisedShare = contrastRatio(foreground, background) < MINIMUM['text-strong'] ? 0.06
    : shareWhere(0.06, 0, (share) => readsOn([mix(foreground, background, share)], foreground, MINIMUM['text-strong']));
  const raised = mix(foreground, background, raisedShare);
  const overlay = mix(foreground, sunken, 0.04);
  const surfaces = [background, sunken, raised, overlay];
  const text = (preferred: number, minimum: number) => mix(foreground, background, shareWhere(preferred, 1, (share) => readsOn(surfaces, mix(foreground, background, share), minimum)));
  return {
    // Titles, a selected row's name, a keycap: the theme's own foreground.
    'text-strong': foreground,
    // Body text, a step down from it.
    text: text(0.82, MINIMUM.text),
    // Hints, labels, counts.
    muted: text(0.6, MINIMUM.muted),
    // The title and status bars, code blocks.
    'surface-sunken': sunken,
    // A card, a keycap.
    'surface-raised': raised,
    // A dialog or a menu over the page.
    'surface-overlay': overlay,
  };
}

// Every text token on every surface that falls short of its minimum, as `muted on surface-raised 2.8`.
export function readabilityFailures(theme: Record<string, string>): string[] {
  const tokens: Record<string, string> = { ...themeTokens(theme), background: theme.background };
  const surfaces = ['background', 'surface-sunken', 'surface-raised', 'surface-overlay'];
  return Object.entries(MINIMUM).flatMap(([text, minimum]) => surfaces
    .map((surface) => ({ surface, ratio: contrastRatio(tokens[text], tokens[surface]) }))
    .filter(({ ratio }) => ratio < minimum)
    .map(({ surface, ratio }) => `${text} on ${surface} ${ratio.toFixed(2)}`));
}
