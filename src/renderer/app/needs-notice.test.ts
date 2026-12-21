import { describe, expect, it } from 'vitest';
import { NO_NOTICES, askingTop, needSaying, noticeText, stepNotices, type Standing } from './needs-notice';

const standing = (paneId: string, marks: Partial<Standing> = {}): Standing => ({
  paneId, need: 'asking', project: 'api', name: `terminal ${paneId}`, saying: 'is waiting', seen: false, ...marks,
});

describe('stepNotices', () => {
  it('shows and sounds a pane that starts needing you', () => {
    const { state, fresh } = stepNotices(NO_NOTICES, [standing('3')]);
    expect(fresh).toBe(true);
    expect(noticeText(state)).toBe('api · terminal 3 is waiting');
  });

  it('does not sound again while the same need stands', () => {
    const first = stepNotices(NO_NOTICES, [standing('3')]).state;
    const again = stepNotices(first, [standing('3')]);
    expect(again.fresh).toBe(false);
    expect(noticeText(again.state)).toBe('api · terminal 3 is waiting');
  });

  it('sounds again for the same pane once its need went and came back', () => {
    const asked = stepNotices(NO_NOTICES, [standing('3')]).state;
    const answered = stepNotices(asked, []);
    expect(noticeText(answered.state)).toBeNull();
    expect(stepNotices(answered.state, [standing('3')]).fresh).toBe(true);
  });

  it('sounds for a pane that finishes after it asked: a new need', () => {
    const asked = stepNotices(NO_NOTICES, [standing('3')]).state;
    const done = stepNotices(asked, [standing('3', { need: 'done', saying: 'has finished' })]);
    expect(done.fresh).toBe(true);
    expect(noticeText(done.state)).toBe('api · terminal 3 has finished');
  });

  it('names the newest and counts the rest, falling back once the newest is answered', () => {
    const one = stepNotices(NO_NOTICES, [standing('3')]).state;
    const two = stepNotices(one, [standing('3'), standing('4')]).state;
    expect(noticeText(two)).toBe('api · terminal 4 is waiting · +1');
    expect(noticeText(stepNotices(two, [standing('3')]).state)).toBe('api · terminal 3 is waiting');
  });

  it('neither shows nor sounds a need you are looking at, nor later once you look away', () => {
    const looking = stepNotices(NO_NOTICES, [standing('0', { seen: true })]);
    expect(looking.fresh).toBe(false);
    expect(noticeText(looking.state)).toBeNull();
    const away = stepNotices(looking.state, [standing('0')]);
    expect(away.fresh).toBe(false);
    expect(noticeText(away.state)).toBeNull();
  });

  it('drops a shown need once you look at it', () => {
    const asked = stepNotices(NO_NOTICES, [standing('0', { saying: 'is asking: Edit?' })]).state;
    expect(noticeText(stepNotices(asked, [standing('0', { saying: 'is asking: Edit?', seen: true })]).state)).toBeNull();
  });

  it('sounds main\'s next question though its first was seen', () => {
    const seen = stepNotices(NO_NOTICES, [standing('0', { saying: 'is asking: Edit?', seen: true })]).state;
    const next = stepNotices(seen, [standing('0', { saying: 'is asking: Run?' })]);
    expect(next.fresh).toBe(true);
    expect(noticeText(next.state)).toBe('api · terminal 0 is asking: Run?');
  });

  it('names a pane asking over a worker that finished after it', () => {
    const asked = stepNotices(NO_NOTICES, [standing('3', { saying: 'is waiting on a permission' })]).state;
    const finished = stepNotices(asked, [
      standing('3', { saying: 'is waiting on a permission' }), standing('4', { need: 'done', saying: 'has finished' }),
    ]).state;
    expect(noticeText(finished)).toBe('api · terminal 3 is waiting on a permission · +1');
    expect(askingTop(finished)?.paneId).toBe('3');
  });

  it('gives the jump key nothing while only a finished worker is named', () => {
    const finished = stepNotices(NO_NOTICES, [standing('4', { need: 'done', saying: 'has finished' })]).state;
    expect(noticeText(finished)).toBe('api · terminal 4 has finished');
    expect(askingTop(finished)).toBeUndefined();
  });
});

describe('needSaying', () => {
  it('says what each need is', () => {
    expect(needSaying('done', false, null)).toBe('has finished');
    expect(needSaying('asking', false, 'Edit src/a.ts?')).toBe('is asking: Edit src/a.ts?');
    expect(needSaying('asking', true, null)).toBe('is waiting on a permission');
    expect(needSaying('asking', false, null)).toBe('is waiting');
  });
});
