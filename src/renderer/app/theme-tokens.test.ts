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

describe('theme tokens', () => {
  it('mixes as CSS color-mix in srgb does', () => {
    expect(mix('#ffffff', '#000000', 0.5)).toBe('#808080');
    expect(mix('#cdd6f4', '#1e1e2e', 1)).toBe('#cdd6f4');
  });

  it('measures contrast as WCAG does', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21);
    expect(contrastRatio('#777777', '#777777')).toBe(1);
  });

  it.each([['the shipped theme', THEME], ['Catppuccin Mocha', MOCHA]])('keeps every text readable on every surface under %s', (_name, theme) => {
    expect(readabilityFailures(theme)).toEqual([]);
  });

  it('puts the bars below the page whichever way the theme orders black', () => {
    const tokens = themeTokens(MOCHA);
    expect(contrastRatio(tokens['surface-sunken'], '#000000')).toBeLessThan(contrastRatio(MOCHA.background, '#000000'));
  });

  it('names a pair that falls short', () => {
    expect(readabilityFailures({ ...THEME, background: '#808080', foreground: '#999999' })).toContain('text on background 1.32');
  });
});
