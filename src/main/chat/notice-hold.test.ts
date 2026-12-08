import { describe, expect, it } from 'vitest';
import type { ChatContent } from '../../shared/app/bridge';
import { heldNoticesText, isHeldNotices } from '../../shared/chat/held-notices';
import { informationOnly, noticeHold, noticeText, wakesMain } from './notice-hold';

const text = (said: string): ChatContent => [{ type: 'text', text: said }];

function sender() {
  const sent: ChatContent[] = [];
  return { sent, send: (content: ChatContent) => { sent.push(content); return `m${sent.length}`; } };
}

describe('noticeHold', () => {
  it('sends a waking message alone when nothing is held', () => {
    const { sent, send } = sender();
    expect(noticeHold().carry(1, text('report'), send)).toBe('m1');
    expect(sent).toEqual([text('report')]);
  });

  it('puts what was held in a block before the next waking message, once', () => {
    const hold = noticeHold();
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

  it('keeps what was held past a slash command', () => {
    const hold = noticeHold();
    const { sent, send } = sender();
    hold.hold(1, 'review started');
    hold.carry(1, text('/compact'), send);
    hold.carry(1, text('hi'), send);
    expect(sent[0]).toEqual(text('/compact'));
    expect(sent[1]).toHaveLength(2);
  });

  it('holds again what a withdrawn message carried, before anything held since', () => {
    const hold = noticeHold();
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
    const hold = noticeHold();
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
    const hold = noticeHold();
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
