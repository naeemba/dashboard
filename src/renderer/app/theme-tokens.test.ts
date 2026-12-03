import { describe, expect, it } from 'vitest';
import { THEME } from '../../shared/app/theme';
import { contrastRatio, mix, readabilityFailures, themeTokens } from './theme-tokens';

// Catppuccin Mocha as alacritty's theme writes it: black lighter than the background, brightWhite
// dimmer than white, the two things the old palette-named surfaces and titles assumed the other way.
const MOCHA = {
  ...THEME,
  background: '#1e1e2e', foreground: '#cdd6f4', black: '#45475a', white: '#bac2de',
  brightBlack: '#585b70', brightWhite: '#a6adc8', blue: '#89b4fa',
};

const THEMES: [string, Record<string, string>][] = [
  ['the shipped theme', THEME],
  ['Catppuccin Mocha', MOCHA],
  ['Catppuccin Latte', { ...THEME, background: '#eff1f5', foreground: '#4c4f69' }],
  ['GitHub Light', { ...THEME, background: '#ffffff', foreground: '#24292f' }],
  ['One Light', { ...THEME, background: '#fafafa', foreground: '#383a42' }],
  ['Solarized Dark', { ...THEME, background: '#002b36', foreground: '#839496' }],
];

describe('theme tokens', () => {
  it('mixes as CSS color-mix in srgb does', () => {
    expect(mix('#ffffff', '#000000', 0.5)).toBe('#808080');
    expect(mix('#cdd6f4', '#1e1e2e', 1)).toBe('#cdd6f4');
  });

  it('measures contrast as WCAG does', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21);
    expect(contrastRatio('#777777', '#777777')).toBe(1);
  });

  it.each(THEMES)('keeps every text readable on every surface under %s', (_name, theme) => {
    expect(readabilityFailures(theme)).toEqual([]);
  });

  it('keeps the card fill when the foreground falls short on the page itself', () => {
    const solarizedLight = { ...THEME, background: '#fdf6e3', foreground: '#657b83' };
    expect(themeTokens(solarizedLight)['surface-raised']).toBe(mix('#657b83', '#fdf6e3', 0.06));
  });

  it('names a pair that falls short', () => {
    expect(readabilityFailures({ ...THEME, background: '#808080', foreground: '#999999' })).toContain('text on background 1.39');
  });
});
