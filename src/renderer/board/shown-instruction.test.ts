import { expect, it } from 'vitest';
import { shownInstruction } from './shown-instruction';

it('writes out the characters a person cannot see, and leaves the text they can', () => {
  expect(shownInstruction('/qa\u200B the\u202E card\u{E0041}\r')).toBe('/qa⟨U+200B⟩ the⟨U+202E⟩ card⟨U+E0041⟩⟨U+000D⟩');
  const plain = 'Run it:\n\tpnpm test\nمی\u200Cخواهم 👩\u200D💻';
  expect(shownInstruction(plain)).toBe(plain);
});
