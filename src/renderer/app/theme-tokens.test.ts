import { describe, expect, it } from 'vitest';
import { THEME } from '../../shared/app/theme';
import { THEMES } from '../../shared/app/themes';
import { contrastRatio, mix, readabilityFailures, themeTokens } from './theme-tokens';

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

  it('names a pair that falls short', () => {
    expect(readabilityFailures({ ...THEME, background: '#808080', foreground: '#999999' })).toContain('text on background 1.39');
  });
});
