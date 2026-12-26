import { describe, expect, it, vi } from 'vitest';
import { nextTurn } from '../../shared/testing/until';
import { createPaneLimits } from './pane-limits';

const UNTIL_FOUR = 'usage limit until 4pm';
const UNTIL_NINE = 'usage limit until 9pm';

function followed() {
  const answers: ((limits: Record<string, string>) => void)[] = [];
  let push: (id: string, state: string | null) => void = () => undefined;
  const changed = vi.fn();
  const limits = createPaneLimits();
  limits.follow({
    onPaneLimit: (listener) => { push = listener; },
    paneLimits: () => new Promise((resolve) => { answers.push(resolve); }),
  }, changed);
  const answer = async (at: number, states: Record<string, string>): Promise<void> => {
    answers[at](states);
    await nextTurn();
  };
  return { limits, changed, answer, push: (id: string, state: string | null) => push(id, state) };
}

describe('createPaneLimits', () => {
  it('has those already waiting when the window loads, then each push', async () => {
    const { limits, changed, answer, push } = followed();
    await answer(0, { '0:0': UNTIL_FOUR });
    expect(limits.of('0:0')).toBe(UNTIL_FOUR);
    push('0:0', null);
    push('0:2', UNTIL_NINE);
    expect([limits.of('0:0'), limits.of('0:2')]).toEqual([undefined, UNTIL_NINE]);
    expect(changed.mock.calls).toEqual([[['0:0']], [['0:0']], [['0:2']]]);
  });

  it('forgets one host\'s limits for the next\'s, whose panes have the same ids', async () => {
    const { limits, answer } = followed();
    await answer(0, { '0:0': UNTIL_FOUR });
    limits.hostChanged();
    expect(limits.of('0:0')).toBeUndefined();
    await answer(1, { '1:0': UNTIL_NINE });
    expect([limits.of('0:0'), limits.of('1:0')]).toEqual([undefined, UNTIL_NINE]);
  });

  it('drops an answer from the host the window has left', async () => {
    const { limits, changed, answer } = followed();
    limits.hostChanged();
    await answer(1, {});
    changed.mockClear();
    await answer(0, { '0:0': UNTIL_FOUR });
    expect(limits.of('0:0')).toBeUndefined();
    expect(changed).not.toHaveBeenCalled();
  });

  it('keeps what it has when the read fails', async () => {
    const limits = createPaneLimits();
    const changed = vi.fn();
    limits.follow({
      onPaneLimit: (listener) => { listener('0:2', UNTIL_NINE); },
      paneLimits: () => Promise.reject(new Error('Lost the host')),
    }, changed);
    await nextTurn();
    expect(limits.of('0:2')).toBe(UNTIL_NINE);
    expect(changed.mock.calls).toEqual([[['0:2']]]);
  });
});
