// The text and surface colours every screen outside a terminal is drawn from, worked out of the theme's
// background and foreground alone. The named palette is a terminal's: its black, white and brightWhite
// sit wherever the theme's author put them, so a surface painted in black or a title in brightWhite
// reads under Default (black darker than the background) and not under Catppuccin Mocha,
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
const MINIMUM = { 'text-strong': 4.5, text: 4.5, muted: 3, 'base-strong': 4.5, 'base-text': 4.5, 'base-muted': 3 };

// The share nearest `preferred`, walking toward `limit` in hundredths, at which `holds` passes;
// `limit` when none does.
function shareWhere(preferred: number, limit: number, holds: (share: number) => boolean): number {
  const step = limit > preferred ? 0.01 : -0.01;
  for (let share = preferred; (limit - share) / step > 0; share = Math.round((share + step) * 100) / 100) {
    if (holds(share)) return share;
  }
  return limit;
}

const readsOn = (surfaces: string[], colour: string, minimum: number): boolean => surfaces.every((surface) => contrastRatio(colour, surface) >= minimum);
const isDark = ({ background, foreground }: Record<string, string>): boolean => luminance(background) < luminance(foreground);

// A step toward the foreground, smaller when the foreground has little contrast to give away. A
// foreground already short of it on the page keeps the full step: shrinking it would buy nothing.
function raisedBy({ background, foreground }: Record<string, string>, preferred: number): string {
  const share = contrastRatio(foreground, background) < MINIMUM['text-strong'] ? preferred
    : shareWhere(preferred, 0, (tried) => readsOn([mix(foreground, background, tried)], foreground, MINIMUM['text-strong']));
  return mix(foreground, background, share);
}

function textOn(surfaces: string[], { background, foreground }: Record<string, string>, preferred: number, minimum: number): string {
  return mix(foreground, background, shareWhere(preferred, 1, (share) => readsOn(surfaces, mix(foreground, background, share), minimum)));
}

// Each published as a CSS custom property of the same name (appearance.ts).
export function themeTokens(theme: Record<string, string>): Record<string, string> {
  const { background, foreground } = theme;
  // A step darker than the page: a quarter black on a dark theme, a few hundredths on a light one,
  // where a quarter turns a white page's bars and dialogs mid-grey.
  const sunken = mix(background, '#000000', isDark(theme) ? 0.75 : 0.95);
  const raised = raisedBy(theme, 0.06);
  const overlay = mix(foreground, sunken, 0.04);
  const surfaces = [background, sunken, raised, overlay];
  return {
    // Titles, a selected row's name, a keycap: the theme's own foreground.
    'text-strong': foreground,
    // Body text, a step down from it.
    text: textOn(surfaces, theme, 0.82, MINIMUM.text),
    // Hints, labels, counts.
    muted: textOn(surfaces, theme, 0.6, MINIMUM.muted),
    // The title and status bars, code blocks.
    'surface-sunken': sunken,
    // A card, a keycap.
    'surface-raised': raised,
    // A dialog or a menu over the page.
    'surface-overlay': overlay,
  };
}

// Laid over whatever is under them: the pointer's fill, the row chosen.
const FILLS = { 'base-hover': 0.05, 'base-selected': 0.09 };

const filled = (fill: keyof typeof FILLS, foreground: string, surfaces: string[]): string[] => surfaces.map((surface) => mix(foreground, surface, FILLS[fill]));

// The foreground, or the nearest colour past it, toward white on a dark theme and black on a light one,
// that reads on every one of `surfaces`. Solarized Dark's own reads on no fill a person could see. One
// short on the page itself is left as the theme has it, as raisedBy leaves it.
function inkOn(surfaces: string[], theme: Record<string, string>): string {
  const { background, foreground } = theme;
  if (contrastRatio(foreground, background) < MINIMUM['base-strong']) return foreground;
  const end = isDark(theme) ? '#ffffff' : '#000000';
  return mix(end, foreground, shareWhere(0, 1, (share) => readsOn(surfaces, mix(end, foreground, share), MINIMUM['base-strong'])));
}

// How far under the page the app's frame sits, in steps of 255. A share of the background instead
// would leave no edge between the two on a theme this near to black.
const FRAME_STEPS = 6;

// The v3 look's colours and shadows (docs/conventions), published beside the other screens'.
// Its fixed scales are parts/tokens.css.
export function baseTokens(theme: Record<string, string>): Record<string, string> {
  const { background, foreground } = theme;
  const dark = isDark(theme);
  const frame = mix(background, '#000000', dark ? Math.max(0, 1 - FRAME_STEPS / Math.max(1, ...channels(background))) : 0.955);
  // On a light theme what is raised is whiter than the page, and its shadow and line set it apart.
  const raised = dark ? raisedBy(theme, 0.04) : '#ffffff';
  const overlay = dark ? raisedBy(theme, 0.06) : '#ffffff';
  const hovered = raisedBy(theme, 0.11);
  const surfaces = [background, frame, raised, overlay];
  const pointedAt = [...surfaces, ...filled('base-hover', foreground, surfaces)];
  const everywhere = [...pointedAt, hovered, ...filled('base-selected', foreground, surfaces)];
  const inked = { background, foreground: inkOn(everywhere, theme) };
  const [line, drop, dialogDrop] = dark
    ? ['rgb(255 255 255 / 10%)', 'rgb(0 0 0 / 34%)', 'rgb(0 0 0 / 45%)']
    : ['rgb(31 35 40 / 9%)', 'rgb(31 35 40 / 13%)', 'rgb(31 35 40 / 20%)'];
  return {
    // Titles and names, body text, then labels and anything unset.
    'base-strong': textOn(everywhere, inked, 0.97, MINIMUM['base-strong']),
    'base-text': textOn(pointedAt, inked, 0.82, MINIMUM['base-text']),
    'base-muted': textOn(everywhere, inked, 0.54, MINIMUM['base-muted']),
    // What the panels sit on; a panel itself is the theme's background.
    'base-frame': frame,
    // A card, a button, a box being typed into.
    'base-raised': raised,
    // A button under the pointer, its text strong.
    'base-raised-hover': hovered,
    // A menu.
    'base-overlay': overlay,
    ...Object.fromEntries(Object.entries(FILLS).map(([fill, share]) => [fill, `color-mix(in srgb, ${foreground} ${share * 100}%, transparent)`])),
    'elevation-button': dark ? '0 0.5px 1px 1px rgb(0 0 0 / 14%)' : '0 1px 1px rgb(31 35 40 / 5%)',
    'elevation-popup': `0 0 0 1px ${line}, 0 12px 32px ${drop}`,
    'elevation-dialog': `0 0 0 1px ${line}, 0 16px 64px ${dialogDrop}`,
  };
}

// Every text token on every surface of its look that falls short of its minimum, as
// `muted on surface-raised 2.8`.
export function readabilityFailures(theme: Record<string, string>): string[] {
  const tokens: Record<string, string> = { ...themeTokens(theme), ...baseTokens(theme), background: theme.background };
  for (const [fill, share] of Object.entries(FILLS)) {
    for (const surface of BASE_SURFACES) tokens[`${fill} over ${surface}`] = mix(theme.foreground, tokens[surface], share);
  }
  return LOOKS.flatMap(({ texts, surfaces }) => texts.flatMap((text) => surfaces
    .map((surface) => ({ surface, ratio: contrastRatio(tokens[text], tokens[surface]) }))
    .filter(({ ratio }) => ratio < MINIMUM[text])
    .map(({ surface, ratio }) => `${text} on ${surface} ${ratio.toFixed(2)}`)));
}

const BASE_SURFACES = ['background', 'base-frame', 'base-raised', 'base-overlay'];

const LOOKS: { texts: (keyof typeof MINIMUM)[]; surfaces: string[] }[] = [
  { texts: ['text-strong', 'text', 'muted'], surfaces: ['background', 'surface-sunken', 'surface-raised', 'surface-overlay'] },
  { texts: ['base-strong', 'base-text', 'base-muted'], surfaces: [...BASE_SURFACES, ...BASE_SURFACES.map((surface) => `base-hover over ${surface}`)] },
  // Body text turns strong on these.
  { texts: ['base-strong', 'base-muted'], surfaces: ['base-raised-hover', ...BASE_SURFACES.map((surface) => `base-selected over ${surface}`)] },
];
