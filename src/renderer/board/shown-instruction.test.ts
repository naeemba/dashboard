import { expect, it } from 'vitest';
import { shownInstruction } from './shown-instruction';

it('writes out the characters a person cannot see, and leaves the text they can', () => {
  expect(shownInstruction('/qa\u200B the\u202E card\u{E0041}\r\u{E0100}\u3164')).toBe('/qa⟨U+200B⟩ the⟨U+202E⟩ card⟨U+E0041⟩⟨U+000D⟩⟨U+E0100⟩⟨U+3164⟩');
  const plain = 'Run it:\n\tpnpm test\nمی\u200Cخواهم 👩\u200D💻 ❤\uFE0F';
  expect(shownInstruction(plain)).toBe(plain);
});
