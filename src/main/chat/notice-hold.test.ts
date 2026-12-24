import { describe, expect, it } from 'vitest';
import type { ChatContent } from '../../shared/app/bridge';
import { heldNoticesText, isHeldNotices } from '../../shared/chat/held-notices';
import { testState } from '../testing/kept-state';
import { informationOnly, noticeHold, noticeText, wakesMain } from './notice-hold';

const text = (said: string): ChatContent => [{ type: 'text', text: said }];

function sender() {
  const sent: ChatContent[] = [];
  return { sent, send: (content: ChatContent) => { sent.push(content); return `m${sent.length}`; } };
}

describe('noticeHold', () => {
  it('sends a waking message alone when nothing is held', () => {
    const { sent, send } = sender();
    expect(noticeHold(testState().rows('held-notices')).carry(1, text('report'), send)).toBe('m1');
    expect(sent).toEqual([text('report')]);
  });

  it('puts what was held in a block before the next waking message, once', () => {
    const hold = noticeHold(testState().rows('held-notices'));
    const { sent, send } = sender();
    hold.hold(1, 'review started');
    hold.hold(1, 'q1 started');
    hold.hold(2, 'other page');
    hold.carry(1, text('report'), send);
    hold.carry(1, text('next'), send);
    expect(sent).toEqual([
      [{ type: 'text', text: heldNoticesText(['review started', 'q1 started']) }, ...text('report')],
      text('next'),
    ]);
  });

  // Told a review started, then the app restarted: main still hears it with the next thing that wakes it.
  it('has what was held for a project after a restart, in whichever slot it opens', () => {
    const kept = testState().rows('held-notices');
    const before = noticeHold(kept);
    before.opened(1, '/work/api');
    before.opened(2, '/work/web');
    before.hold(1, 'review started');
    before.hold(2, 'q1 started');
    before.carry(2, text('report'), () => 'm1');
    const after = noticeHold(kept);
    after.opened(1, '/work/web');
    after.opened(2, '/work/api');
    const { sent, send } = sender();
    after.carry(1, text('one'), send);
    after.carry(2, text('two'), send);
    expect(sent).toEqual([text('one'), [{ type: 'text', text: heldNoticesText(['review started']) }, ...text('two')]]);
    expect(kept.read()).toEqual({});
  });

  it('forgets what was held for a project that closed, after a restart too', () => {
    const kept = testState().rows('held-notices');
    const hold = noticeHold(kept);
    hold.opened(1, '/work/api');
    hold.hold(1, 'review started');
    hold.drop(1);
    expect(kept.read()).toEqual({});
  });

  it('keeps what was held past a slash command', () => {
    const hold = noticeHold(testState().rows('held-notices'));
    const { sent, send } = sender();
    hold.hold(1, 'review started');
    hold.carry(1, text('/compact'), send);
    hold.carry(1, text('hi'), send);
    expect(sent[0]).toEqual(text('/compact'));
    expect(sent[1]).toHaveLength(2);
  });

  it('holds again what a withdrawn message carried, before anything held since', () => {
    const hold = noticeHold(testState().rows('held-notices'));
    const { sent, send } = sender();
    hold.hold(1, 'first');
    const id = hold.carry(1, text('report'), send);
    hold.hold(1, 'second');
    hold.withdrawn(1, 'not it');
    hold.withdrawn(1, id);
    hold.carry(1, text('again'), send);
    expect(sent[1]?.[0]).toEqual({ type: 'text', text: heldNoticesText(['first', 'second']) });
  });

  it('puts back what an earlier carrier carried when a later one is in flight', () => {
    const hold = noticeHold(testState().rows('held-notices'));
    const { sent, send } = sender();
    hold.hold(1, 'review started');
    const first = hold.carry(1, text('worker 1 done'), send);
    hold.hold(1, 'q4 started');
    hold.carry(1, text('worker 2 done'), send);
    hold.withdrawn(1, first);
    hold.carry(1, text('again'), send);
    expect(sent[2]?.[0]).toEqual({ type: 'text', text: heldNoticesText(['review started']) });
  });

  it('forgets a closed page\'s held notices', () => {
    const hold = noticeHold(testState().rows('held-notices'));
    const { sent, send } = sender();
    hold.hold(1, 'review started');
    hold.drop(1);
    hold.carry(1, text('hi'), send);
    expect(sent).toEqual([text('hi')]);
  });
});

describe('notice kinds', () => {
  it('wakes main with plain text only', () => {
    expect(wakesMain('a report')).toBe(true);
    expect(wakesMain(informationOnly('review started'))).toBe(false);
    expect(noticeText(informationOnly('review started'))).toBe('review started');
  });

  it('recognises the held block it builds', () => {
    expect(isHeldNotices(heldNoticesText(['x']))).toBe(true);
    expect(isHeldNotices('x')).toBe(false);
  });
});
