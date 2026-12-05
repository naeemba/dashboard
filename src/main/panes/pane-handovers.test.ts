import { describe, expect, it } from 'vitest';
import { paneHandovers } from './pane-handovers';

describe('paneHandovers', () => {
  it('refuses text for a pane only while its session is being replaced', () => {
    const handovers = paneHandovers();
    expect(handovers.refusal('0:2')).toBeNull();
    const end = handovers.begin('0:2', 'a review is starting');
    expect(handovers.refusal('0:2')).toBe('nothing typed into 0:2: a review is starting');
    expect(handovers.refusal('0:3')).toBeNull();
    end();
    expect(handovers.refusal('0:2')).toBeNull();
  });

  it('keeps a later handover of the same pane when the earlier one ends', () => {
    const handovers = paneHandovers();
    const first = handovers.begin('0:2', 'first');
    handovers.begin('0:2', 'second');
    first();
    expect(handovers.refusal('0:2')).toBe('nothing typed into 0:2: second');
  });
});
