import { describe, expect, it, vi } from 'vitest';
import { off } from '../../../shared/testing/features-off';
import { GUIDE_USAGE, guideAnswer } from './guide-cli';
import { GUIDES, guideText } from './guides';
import type { GuideReader } from './guide-reader';

vi.mock('../../../shared/features/is-feature-on', () => import('../../../shared/testing/features-off'));

const MAIN: GuideReader = { role: 'main', readOnly: false };

describe('dashboard guide', () => {
  it('lists the guides a session was started with, and prints one', () => {
    const list = guideAnswer([], 'board,sandbox,later-one', MAIN, null);
    expect(list).toEqual({ ok: true, text: expect.stringContaining(GUIDES.board.about) as string });
    expect(list.text).not.toContain(GUIDES.pages.about);
    for (const reader of [MAIN, { role: 'manager', readOnly: false } as const]) {
      expect(guideAnswer(['board'], 'board,sandbox', reader, null)).toEqual({ ok: true, text: guideText('board', reader).trimEnd() });
    }
  });

  it('refuses one the session has no use for, one there is not, and two at once', () => {
    expect(guideAnswer(['browser'], 'board', MAIN, null)).toEqual({ ok: false, text: expect.stringMatching(/^The guide "browser" is about something this session does not have[^]*board/) as string });
    expect(guideAnswer(['toString'], 'board', MAIN, null)).toEqual({ ok: false, text: expect.stringMatching(/^There is no guide "toString"/) as string });
    expect(guideAnswer(['board', 'pages'], 'board', MAIN, null)).toEqual({ ok: false, text: GUIDE_USAGE });
  });

  it('has every guide outside such a session, but for a feature that is off', () => {
    off.add('browser');
    expect(guideAnswer(['jobs'], undefined, MAIN, null).ok).toBe(true);
    expect(guideAnswer(['browser'], undefined, MAIN, '/work/api').ok).toBe(false);
  });
});
