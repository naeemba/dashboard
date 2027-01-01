import { expect, it } from 'vitest';
import { isDark } from './luminance';

it('calls a theme dark when its background is darker than its text', () => {
  expect(isDark({ background: '#1e1e2e', foreground: '#cdd6f4' })).toBe(true);
  expect(isDark({ background: '#ffffff', foreground: '#1f2328' })).toBe(false);
});
