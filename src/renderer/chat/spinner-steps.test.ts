import { describe, expect, it, vi } from 'vitest';
import { stepSpinner } from './spinner-steps';

function startAnimation(animationName: string, startTime: number) {
  const updateTiming = vi.fn();
  const animation = { effect: { updateTiming }, startTime };
  const target = { getAnimations: () => [animation] };
  stepSpinner({ animationName, target } as unknown as AnimationEvent);
  return { animation, updateTiming };
}

describe('stepSpinner', () => {
  it('turns every spinner in steps, all at the same moment', () => {
    const first = startAnimation('chat-spin', 120);
    const second = startAnimation('chat-spin', 457);
    expect(first.updateTiming).toHaveBeenCalledWith({ easing: expect.stringMatching(/^steps\(\d+\)$/) });
    expect(second.updateTiming.mock.calls).toEqual(first.updateTiming.mock.calls);
    expect(second.animation.startTime).toBe(first.animation.startTime);
  });

  it('leaves any other animation alone', () => {
    const { animation, updateTiming } = startAnimation('fade-in', 120);
    expect(updateTiming).not.toHaveBeenCalled();
    expect(animation.startTime).toBe(120);
  });
});
