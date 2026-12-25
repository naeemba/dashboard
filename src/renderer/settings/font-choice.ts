import { markedRows, type SearchRow } from '../../shared/app/fuzzy';
import { DEFAULT_FONT } from '../../shared/settings/settings';

// What the Font row's list offers: the default first, the one on now if it is another, then the
// monospace fonts installed on this machine. What is typed is a row of its own when no font is called
// that, last, so Enter on a few letters takes the best match. `installed` is null while they are being
// read: no typed row then, or Enter would keep `menl` for want of Menlo.

// What the pane beside the list shows, in the font highlighted.
export const FONT_SAMPLE = [
  'The quick brown fox jumps over the lazy dog', '0O 1lI| {}[]() <> => != === &&', '$ git log --oneline -3', '├── src  │  └── main.ts  ✓',
].join('\n');

export function fontRows(installed: readonly string[] | null, on: string, query: string): SearchRow<string>[] {
  const fonts = [...new Set([DEFAULT_FONT.name, on, ...installed ?? []])];
  const typed = query.trim();
  const rows = markedRows(fonts, on, (font) => font, query, (font) => (font === DEFAULT_FONT.name ? 'default' : ''));
  if (installed !== null && typed !== '' && !fonts.some((font) => font.toLowerCase() === typed.toLowerCase())) {
    rows.push({ name: `Use "${typed}"`, detail: 'not in the list', choice: typed });
  }
  return rows.map((row) => ({ ...row, preview: FONT_SAMPLE }));
}

// Whether a font draws every letter as wide, told by its narrowest and widest: no font says so itself.
export const isMonospace = (widthOf: (text: string) => number): boolean => widthOf('iiii') === widthOf('WWWW');

// Chromium's Local Font Access, which TypeScript's DOM types leave out. Electron grants it unasked.
type FontAccess = { queryLocalFonts(): Promise<{ family: string }[]> };

// Asked each time the list opens, so a font installed since is in it; only the first is slow, a second
// or so.
export async function installedMonospaceFonts(): Promise<string[]> {
  const fonts = await (window as unknown as FontAccess).queryLocalFonts();
  const canvas = document.createElement('canvas').getContext('2d')!;
  // Serif behind it, so a font with no Latin letters is measured in one that is not monospace.
  const widthIn = (family: string) => (text: string): number => {
    canvas.font = `16px ${JSON.stringify(family)}, serif`;
    return canvas.measureText(text).width;
  };
  return [...new Set(fonts.map(({ family }) => family))].filter((family) => isMonospace(widthIn(family)))
    .sort((one, other) => one.localeCompare(other));
}
