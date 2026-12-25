import { describe, expect, it } from 'vitest';
import { DEFAULT_FONT } from '../../shared/settings/settings';
import { fontRows, isMonospace } from './font-choice';

const choices = (installed: string[] | null, on: string, query = ''): string[] => fontRows(installed, on, query).map(({ choice }) => choice);

describe('fontRows', () => {
  it('lists the default first, then the font on now, then the installed ones, none twice', () => {
    expect(choices(['Hack', 'Menlo', DEFAULT_FONT.name], 'Menlo')).toEqual([DEFAULT_FONT.name, 'Menlo', 'Hack']);
    expect(choices(['Hack'], DEFAULT_FONT.name)).toEqual([DEFAULT_FONT.name, 'Hack']);
  });

  it('keeps a font on now that is not installed, so Enter straight away changes nothing', () => {
    expect(choices(['Hack'], 'Iosevka')).toContain('Iosevka');
  });

  it('does not offer a few letters as a font while the installed ones are still being read', () => {
    expect(choices(null, 'Hack')).toEqual([DEFAULT_FONT.name, 'Hack']);
    expect(choices(null, 'Hack', 'menl')).toEqual([]);
  });

  it('offers what is typed after the matches, unless a font is called that', () => {
    expect(choices(['Fira Code', 'Menlo'], 'Menlo', ' Fira ')).toEqual(['Fira Code', 'Fira']);
    expect(choices(['Fira Code'], 'Menlo', 'fira code')).toEqual(['Fira Code']);
    expect(choices(['Hack'], 'Menlo', 'Zzz')).toEqual(['Zzz']);
    expect(choices(['Hack'], 'Menlo', '  ')).not.toContain('');
  });
});

it('calls a font monospace when its narrowest and widest letters are as wide', () => {
  expect(isMonospace((text) => text.length * 8)).toBe(true);
  expect(isMonospace((text) => (text.startsWith('i') ? 12 : 60))).toBe(false);
});
