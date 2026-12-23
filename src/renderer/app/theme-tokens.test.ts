import { describe, expect, it } from 'vitest';
import { THEME } from '../../shared/app/theme';
import { THEMES } from '../../shared/app/themes';
import { baseTokens, contrastRatio, mix, readabilityFailures, themeTokens } from './theme-tokens';

// Every theme the settings screen lists (themes.ts), named the way the list names it.
const SHIPPED: [string, Record<string, string>][] = THEMES.map((theme) => [theme.name, theme.colours]);

describe('theme tokens', () => {
  it('mixes as CSS color-mix in srgb does', () => {
    expect(mix('#ffffff', '#000000', 0.5)).toBe('#808080');
    expect(mix('#cdd6f4', '#1e1e2e', 1)).toBe('#cdd6f4');
  });

  it('measures contrast as WCAG does', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21);
    expect(contrastRatio('#777777', '#777777')).toBe(1);
  });

  it.each(SHIPPED)('keeps every text readable on every surface under %s', (_name, theme) => {
    expect(readabilityFailures(theme)).toEqual([]);
  });

  it('keeps the card fill when the foreground falls short on the page itself', () => {
    const solarizedLight = { ...THEME, background: '#fdf6e3', foreground: '#657b83' };
    expect(themeTokens(solarizedLight)['surface-raised']).toBe(mix('#657b83', '#fdf6e3', 0.06));
  });

  it('keeps the v3 frame a visible step under the page on a near-black theme, and black under black', () => {
    expect(baseTokens({ ...THEME, background: '#0f1011' })['base-frame']).toBe('#0a0a0b');
    expect(baseTokens(THEME)['base-frame']).toBe('#23272e');
    expect(baseTokens({ ...THEME, background: '#000000' })['base-frame']).toBe('#000000');
  });

  it('raises a v3 card to white on a light theme, toward the text on a dark one', () => {
    expect(baseTokens({ ...THEME, background: '#eff1f5', foreground: '#4c4f69' })['base-raised']).toBe('#ffffff');
    expect(baseTokens(THEME)['base-raised']).toBe(mix('#ffffff', THEME.background, 0.04));
  });

  it('takes v3 text past the foreground only where a fill would hide it', () => {
    const strongUnder = (id: string) => {
      const { colours } = THEMES.find((theme) => theme.id === id)!;
      return contrastRatio(baseTokens(colours)['base-strong'], colours.background) / contrastRatio(colours.foreground, colours.background);
    };
    expect(strongUnder('solarized-dark')).toBeGreaterThan(1);
    expect(strongUnder('catppuccin-mocha')).toBeLessThanOrEqual(1);
  });

  it('names a pair that falls short', () => {
    expect(readabilityFailures({ ...THEME, background: '#808080', foreground: '#999999' })).toEqual(expect.arrayContaining(['text on background 1.39', 'base-text on background 1.39']));
  });
});
