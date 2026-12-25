import { describe, expect, it } from 'vitest';
import { asEdited, commentEntry, entriesMessage, holdsEntry, numbered, replaceEntry, startsCommand, takenOff, withEntry, withoutEntry } from './comment-box';
import type { LineComment } from './line-comments';

const comment = (over: Partial<LineComment> = {}): LineComment => ({
  id: 'c1', root: '/w/fix', branch: 'fix', name: 'src/a.ts', side: 'after', from: 4, to: 4, quote: ['+four'], text: 'why four?', ...over,
});
const FOUR = '### src/a.ts:4\n> +four\nwhy four?';
const OLD = '### src/a.ts:2-3 (removed)\n> -old\n> -\nkeep this';
const four = commentEntry(comment(), null);
const old = commentEntry(comment({ id: 'c2', from: 2, to: 3, side: 'before', quote: ['-old', '-'], text: 'keep this' }), null);
const HOW = entriesMessage([four]).split('\n')[0];

describe('commentEntry', () => {
  it('is the file and lines, the code quoted and the words', () => {
    expect([four, old].map(({ head, body }) => `${head}\n${body}`)).toEqual([FOUR, OLD]);
  });

  it('has no carriage return, which a text box drops, and no empty line, which ends it', () => {
    expect(commentEntry(comment({ quote: ['+four\r'] }), null)).toEqual(four);
    expect(commentEntry(comment({ text: 'why?\n\n \nUse five' }), null).body).toBe('> +four\nwhy?\nUse five');
  });

  it('says where the lines are to an agent that is not there', () => {
    expect(commentEntry(comment(), { branch: 'fix', folder: '/w/fix' }).head).toBe('### src/a.ts:4, branch fix in /w/fix');
    expect(commentEntry(comment(), { branch: '', folder: '/w/fix' }).head).toBe('### src/a.ts:4, in /w/fix');
  });
});

describe('the entries in a box', () => {
  it('stack in the order written under one line on how to answer, after what was typed', () => {
    expect(HOW).toMatch(/one by one, in order\. Head each answer with its comment/);
    expect(withEntry(withEntry('Look at this\n', four), old)).toBe(`Look at this\n\n${HOW}\n\n${FOUR}\n\n${OLD}`);
  });

  it('go out on their own, the line on how to answer with the last', () => {
    const one = withoutEntry(`${withEntry(withEntry('Before', four), old)}\n\nAfter`, four, [old]);
    expect(one).toBe(`Before\n\n${HOW}\n\n${OLD}\n\nAfter`);
    expect(withoutEntry(one, old, [])).toBe('Before\n\nAfter');
    expect([withEntry('', four), 'Mine', FOUR].map((text) => withoutEntry(text, four, []))).toEqual(['', 'Mine', '']);
  });

  it('are found by their heading once edited, up to the next empty line', () => {
    const edited = `${HOW}\n\n${FOUR} And five?\nToo.\n\nMy own words`;
    expect(withoutEntry(edited, four, [])).toBe('My own words');
    expect(asEdited(edited, four, { head: '### there', body: 'x' })).toEqual({ head: '### there', body: '> +four\nwhy four? And five?\nToo.' });
    expect(asEdited('', four, old)).toEqual(old);
    expect(holdsEntry('src/a.ts:4', four)).toBe(false);
  });

  it('have a heading each on one line of code', () => {
    const second = numbered(FOUR, { ...four, body: 'and how?' });
    expect(second.head).toBe('### src/a.ts:4 (2)');
    const both = withEntry(withEntry('', four), second);
    expect(numbered(both, four).head).toBe('### src/a.ts:4 (3)');
    expect(withoutEntry(both, four, [second])).toBe(`${HOW}\n\n### src/a.ts:4 (2)\nand how?`);
    expect(entriesMessage([four, four])).toBe(`${HOW}\n\n${FOUR}\n\n${FOUR.replace(':4', ':4 (2)')}`);
  });

  it('are reworded in place, or added again once gone', () => {
    const reworded = { ...four, body: 'why not five?' };
    expect(replaceEntry(withEntry(withEntry('', four), old), reworded)).toBe(`${HOW}\n\n### src/a.ts:4\nwhy not five?\n\n${OLD}`);
    expect(replaceEntry('', reworded)).toBe(`${HOW}\n\n### src/a.ts:4\nwhy not five?`);
  });
});

describe('startsCommand', () => {
  it('is a slash command, and not a path or a word', () => {
    expect(['/model', '/rename the cart', ' /mcp:x y\nz'].map(startsCommand)).toEqual([true, true, true]);
    expect(['', 'see /model', '/work/api is slow'].map(startsCommand)).toEqual([false, false, false]);
  });
});

describe('takenOff', () => {
  it('is the ones gone from the list that were not sent', () => {
    const [kept, sent, gone] = [comment(), comment({ id: 'c2', sent: true }), comment({ id: 'c3' })];
    expect(takenOff([kept, sent, gone], [{ ...kept, text: 'why?' }])).toEqual([gone]);
  });
});
