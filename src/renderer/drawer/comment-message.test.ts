import { describe, expect, it } from 'vitest';
import { chipLabel, commentPlace, startsCommand, withComments } from './comment-message';
import type { LineComment } from './line-comments';

const comment = (over: Partial<LineComment> = {}): LineComment => ({
  id: 'c1', root: '/w/fix', branch: 'fix', name: 'src/a.ts', side: 'after', from: 4, to: 4, quote: ['+four'], text: 'why four?', ...over,
});

describe('chipLabel', () => {
  it('is the file\'s name, the lines and the words on one line', () => {
    expect(chipLabel(comment())).toBe('a.ts:4 · why four?');
    expect(chipLabel(comment({ to: 6, text: 'two\n\nlines' }))).toBe('a.ts:4-6 · two lines');
  });
});

describe('commentPlace', () => {
  it('says which lines, and whose to an agent that is not there', () => {
    expect(commentPlace(comment({ from: 2, side: 'before' }), null)).toBe('src/a.ts:2-4 (removed)');
    expect(commentPlace(comment(), { branch: 'fix', folder: '.worktrees/fix' })).toBe('src/a.ts:4, branch fix in .worktrees/fix');
    expect(commentPlace(comment(), { branch: '', folder: '/w/fix' })).toBe('src/a.ts:4, in /w/fix');
    expect(commentPlace(comment(), { branch: 'fix' })).toBe('src/a.ts:4, branch fix');
  });
});

describe('withComments', () => {
  it('writes them out in order under what was typed and one line on how to answer', () => {
    const [typed, how, ...entries] = withComments('Look at these', [{ comment: comment(), at: null }, { comment: comment({ from: 9, to: 9, text: 'and this?' }), at: null }]).split('\n\n');
    expect(typed).toBe('Look at these');
    expect(how).toMatch(/one by one, in order\. Head each answer with its comment/);
    expect(entries).toEqual(['### src/a.ts:4\n> +four\nwhy four?', '### src/a.ts:9\n> +four\nand this?']);
  });

  it('starts with that line when nothing was typed, and is what was typed with no comment', () => {
    expect(withComments('', [{ comment: comment(), at: null }])).toMatch(/^Answer my comments/);
    expect(withComments('hello', [])).toBe('hello');
  });
});

describe('startsCommand', () => {
  it('is a slash command, and not a path or a word', () => {
    expect(['/model', '/rename the cart', ' /mcp:x y\nz'].map(startsCommand)).toEqual([true, true, true]);
    expect(['', 'see /model', '/work/api is slow'].map(startsCommand)).toEqual([false, false, false]);
  });
});
