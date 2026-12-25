import { describe, expect, it } from 'vitest';
import { commentChanges, commentEntry, commentsMessage, findEntry, replaceEntry, withEntry, withoutEntry } from './comment-box';
import type { LineComment } from './line-comments';

const comment = (over: Partial<LineComment> = {}): LineComment => ({
  id: 'c1', root: '/w/fix', branch: 'fix', name: 'src/a.ts', side: 'after', from: 4, to: 4, quote: ['+four'], text: 'why four?', ...over,
});
const four = commentEntry(comment(), null);
const old = commentEntry(comment({ id: 'c2', from: 2, to: 3, side: 'before', quote: ['-old', '-'], text: 'keep this' }), null);
const HOW = commentsMessage([comment()]).split('\n')[0];

describe('commentEntry', () => {
  it('is the file and lines, the code quoted and the words, with no carriage return', () => {
    expect(four.whole).toBe('### src/a.ts:4\n> +four\nwhy four?');
    expect(old.whole).toBe('### src/a.ts:2-3 (removed)\n> -old\n> -\nkeep this');
    expect(commentEntry(comment({ quote: ['+four\r'] }), null).whole).toBe(four.whole);
  });

  it('says where the lines are to an agent that is not there', () => {
    expect(commentEntry(comment(), { branch: 'fix', folder: '/w/fix' }).head).toBe('### src/a.ts:4, branch fix in /w/fix');
    expect(commentEntry(comment(), { branch: '', folder: '/w/fix' }).head).toBe('### src/a.ts:4, in /w/fix');
  });
});

describe('the entries in a box', () => {
  it('stack in the order written under one line on how to answer, after what was typed', () => {
    expect(HOW).toMatch(/one by one, in order\. Head each answer with its comment/);
    expect(withEntry(withEntry('Look at this\n', four), old)).toBe(`Look at this\n\n${HOW}\n\n${four.whole}\n\n${old.whole}`);
    expect(commentsMessage([comment()])).toBe(`${HOW}\n\n${four.whole}`);
  });

  it('go out on their own, the line on how to answer with the last', () => {
    const both = `${withEntry(withEntry('Before', four), old)}\n\nAfter`;
    const one = withoutEntry(both, four, [old]);
    expect(one).toBe(`Before\n\n${HOW}\n\n${old.whole}\n\nAfter`);
    expect(withoutEntry(one, old, [])).toBe('Before\n\nAfter');
    expect(withoutEntry(withEntry('', four), four, [])).toBe('');
    expect(withoutEntry('Mine', four, [])).toBe('Mine');
    expect(withoutEntry(four.whole, four, [])).toBe('');
  });

  it('are found by their heading once edited, up to the next empty line', () => {
    const edited = `${HOW}\n\n${four.whole} And five?\nToo.\n\nMy own words`;
    const found = findEntry(edited, four);
    expect(found && edited.slice(found.start, found.end)).toBe(`${four.whole} And five?\nToo.`);
    expect(withoutEntry(edited, four, [])).toBe('My own words');
    expect(withoutEntry(`${four.whole} And five?`, four, [])).toBe('');
    expect(findEntry('src/a.ts:4', four)).toBeNull();
  });

  it('are found whole once edited with an empty line in them, and no further', () => {
    const parted = commentEntry(comment({ text: 'First part\n\nSecond part' }), null);
    const edited = parted.whole.replace('First', 'Opening');
    const box = `${HOW}\n\n${edited}\n\nMy own words`;
    expect(withoutEntry(box, parted, [])).toBe('My own words');
    expect(replaceEntry(box, parted, four, [])).toBe(`${HOW}\n\n${four.whole}\n\nMy own words`);
    // The empty line taken out there: what follows is not its own.
    expect(withoutEntry(box.replace('part\n\nSecond', 'part\nSecond'), parted, [])).toBe('My own words');
    // Its second part taken out there: the next entry stays.
    expect(withoutEntry(`${HOW}\n\n${edited.replace('\n\nSecond part', '')}\n\n${old.whole}`, parted, [old])).toBe(`${HOW}\n\n${old.whole}`);
  });

  it('are told apart on one line of code', () => {
    const longer = commentEntry(comment({ id: 'c3', text: 'why four? and how' }), null);
    const both = withEntry(withEntry('', longer), four);
    expect(withoutEntry(both, four, [longer])).toBe(`${HOW}\n\n${longer.whole}`);
    expect(findEntry(`${HOW}\n\n${longer.whole}`, four, [longer])).toBeNull();
  });

  it('are reworded in place, or added again once gone', () => {
    const reworded = commentEntry(comment({ text: 'why not five?' }), null);
    expect(replaceEntry(withEntry(withEntry('', four), old), four, reworded, [old])).toBe(`${HOW}\n\n${reworded.whole}\n\n${old.whole}`);
    expect(replaceEntry('', four, reworded, [])).toBe(`${HOW}\n\n${reworded.whole}`);
  });
});

describe('commentChanges', () => {
  it('is the new and the reworded, and the unsent ones taken off', () => {
    const [kept, sent, gone] = [comment(), comment({ id: 'c2' }), comment({ id: 'c3' })];
    const reworded = { ...kept, text: 'why?' };
    const added = comment({ id: 'c4' });
    expect(commentChanges([kept, sent, gone], [reworded, { ...sent, sent: true }, added])).toEqual({ written: [reworded, added], removed: [gone] });
    expect(commentChanges([{ ...sent, sent: true }], [])).toEqual({ written: [], removed: [] });
  });
});
