import { expect, it, vi } from 'vitest';
import { mainButtonTitle } from './main-button';

// page.ts builds terminals, which need a browser; the title needs none of it.
vi.mock('../app/page', () => ({}));

it('says how main stands, what a click does and its key, when it has one', () => {
  expect(mainButtonTitle('Working', false, 'Ctrl+Shift+\\')).toBe('Main: Working · collapse it (Ctrl+Shift+\\)');
  expect(mainButtonTitle('Ready', true, null)).toBe('Main: Ready · bring it back');
});
