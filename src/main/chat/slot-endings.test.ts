import { describe, expect, it } from 'vitest';
import { slotEndings } from './slot-endings';

describe('slotEndings', () => {
  it('holds what comes after a slot\'s end until the end is told', async () => {
    const endings = slotEndings();
    const order: string[] = [];
    let answer = (): void => undefined;
    const told = endings.ending(2, () => new Promise<void>((resolve) => { answer = resolve; }).then(() => { order.push('ended'); }));
    endings.after(2, () => order.push('prompt'));
    const started = endings.settled(2).then(() => order.push('started'));
    endings.after(3, () => order.push('other slot'));
    expect(order).toEqual(['other slot']);
    answer();
    await told;
    await started;
    expect(order).toEqual(['other slot', 'ended', 'prompt', 'started']);
  });

  it('runs at once once the end is told', async () => {
    const endings = slotEndings();
    await endings.ending(2, async () => undefined);
    const order: string[] = [];
    endings.after(2, () => order.push('prompt'));
    expect(order).toEqual(['prompt']);
  });

  // A newer end while one is told: the first one finishing does not let go of the second.
  it('holds on for the latest end, and goes on past an end that failed to be told', async () => {
    const endings = slotEndings();
    let answer = (): void => undefined;
    const first = endings.ending(2, () => Promise.reject(new Error('journal')));
    const second = endings.ending(2, () => new Promise<void>((resolve) => { answer = resolve; }));
    await first;
    const order: string[] = [];
    endings.after(2, () => order.push('prompt'));
    expect(order).toEqual([]);
    answer();
    await second;
    expect(order).toEqual(['prompt']);
  });

  it('skips what was held for a slot stopped before its end was told', async () => {
    const endings = slotEndings();
    let answer = (): void => undefined;
    const told = endings.ending(2, () => new Promise<void>((resolve) => { answer = resolve; }));
    const order: string[] = [];
    endings.after(2, () => order.push('dropped'));
    endings.drop(2);
    endings.after(2, () => order.push('prompt'));
    answer();
    await told;
    await Promise.resolve();
    expect(order).toEqual(['prompt']);
  });
});
