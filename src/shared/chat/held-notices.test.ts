import { describe, expect, it } from 'vitest';
import { heldNoticesList, heldNoticesText } from './held-notices';

describe('heldNoticesList', () => {
  it('gives the block its list without the heading main reads', () => {
    expect(heldNoticesList(heldNoticesText(['Review started.', 'Queued start started.']))).toBe('- Review started.\n- Queued start started.');
  });

  it('reads nothing else as a block', () => {
    expect(heldNoticesList('Stopped.')).toBeNull();
  });
});
