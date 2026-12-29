import { expect, it } from 'vitest';
import { enterDoes, hasMoreBelow, instructionKeys, SETTLE_MS } from './instruction-enter';

it('agrees only at the end of the text, and never with an Enter that was on its way', () => {
  expect(enterDoes(false, SETTLE_MS - 1)).toBe('nothing');
  expect(enterDoes(true, SETTLE_MS)).toBe('shows more');
  expect(enterDoes(false, SETTLE_MS)).toBe('agrees');
});

it('knows and says when the text goes on below what is shown', () => {
  expect(hasMoreBelow({ scrollHeight: 900, scrollTop: 0, clientHeight: 400 })).toBe(true);
  expect(hasMoreBelow({ scrollHeight: 900, scrollTop: 499.5, clientHeight: 400 })).toBe(false);
  expect(instructionKeys(true)).toContain('more below');
  expect(instructionKeys(false)).toContain('lets it run');
});
