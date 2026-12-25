import { describe, expect, it } from 'vitest';
import { informationOnly, noticeText, wakesMain } from './notice';

describe('notice kinds', () => {
  it('wakes main with plain text only', () => {
    expect(wakesMain('a report')).toBe(true);
    expect(wakesMain(informationOnly('review started'))).toBe(false);
    expect(noticeText(informationOnly('review started'))).toBe('review started');
  });
});
