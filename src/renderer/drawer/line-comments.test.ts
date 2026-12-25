import { describe, expect, it } from 'vitest';
import { parseDiff } from '../../shared/drawer/changes';
import { commentsMessage, keptComments, linesPlace, lineSpan, parseComments, SENT_KEPT, unsentIn, type LineComment } from './line-comments';

const comment = (over: Partial<LineComment> = {}): LineComment => ({
  id: 'c1', root: '/w/fix', branch: 'fix', name: 'src/a.ts', side: 'after', from: 4, to: 4, quote: ['+four'], text: 'why four?', ...over,
});
const { lines } = parseDiff('@@ -3,3 +3,3 @@\n three\n-4\n+four\n five')[0];

describe('linesPlace', () => {
  it('names a run by the file as it is now, the removed lines in it quoted', () => {
    expect(linesPlace(lines.slice(1, 4))).toEqual({ side: 'after', from: 4, to: 5, quote: ['-4', '+four', ' five'] });
  });

  it('names lines only removed by their numbers in the base, and no line as nothing', () => {
    expect(linesPlace(lines.slice(1, 2))).toEqual({ side: 'before', from: 4, to: 4, quote: ['-4'] });
    expect(linesPlace([])).toBeNull();
  });
});

describe('commentsMessage', () => {
  it('says each comment under its file and line with the lines quoted, file by file from the top', () => {
    const sent = commentsMessage([
      comment({ name: 'src/b.ts', from: 9, to: 9, quote: ['+b'], text: 'second file' }),
      comment({ from: 7, to: 8, quote: [' x', '+y'], text: 'two lines\nof words' }),
      comment({ from: 2, to: 2, side: 'before', quote: ['-old'], text: 'keep this' }),
    ], 'origin/main');
    expect(sent).toBe([
      'My comments on this branch\'s changes against origin/main. Line numbers are from when I wrote each; go by the quoted lines:', '',
      'src/a.ts:2 (removed, as numbered in origin/main)', '> -old', 'keep this', '',
      'src/a.ts:7-8', '>  x', '> +y', 'two lines', 'of words', '',
      'src/b.ts:9', '> +b', 'second file',
    ].join('\n'));
  });
});

describe('unsentIn and lineSpan', () => {
  it('keeps to the folder, the branch checked out there and what was not sent', () => {
    const waiting = comment();
    expect(unsentIn([waiting, comment({ id: 'c2', sent: true }), comment({ id: 'c3', root: '/w/other' }), comment({ id: 'c4', branch: 'other' })], '/w/fix', 'fix')).toEqual([waiting]);
    expect([lineSpan({ from: 4, to: 4 }), lineSpan({ from: 4, to: 6 })]).toEqual(['4', '4-6']);
  });
});

describe('parseComments', () => {
  it('reads back what was kept, and drops what is not a whole comment', () => {
    const kept = [comment(), comment({ id: 'c2', sent: true })];
    const broken = [null, 'x', { ...comment(), text: 1 }, { ...comment(), side: 'left' }, { ...comment(), from: 'a' }, { ...comment(), quote: [1] }];
    expect(parseComments(JSON.stringify([...kept, ...broken]))).toEqual(kept);
    expect([null, '{', '{}'].map(parseComments)).toEqual([[], [], []]);
  });
});

describe('keptComments', () => {
  it('drops the oldest sent past the limit and never one still waiting', () => {
    const sent = Array.from({ length: SENT_KEPT + 2 }, (_, index) => comment({ id: `s${index}`, sent: true }));
    const kept = keptComments([comment({ id: 'waiting' }), ...sent]);
    expect(kept.map((each) => each.id).slice(0, 2)).toEqual(['waiting', 's2']);
    expect(kept).toHaveLength(SENT_KEPT + 1);
  });
});
