import { describe, expect, it } from 'vitest';
import { caretRowText, historyRows, onEdgeRow, promptHistory, recall, sentPrompts, staleConversations, STASH_KEPT, stashDraft, stashedText } from './chat-history';

describe('recall', () => {
  it('walks back from the draft to the oldest prompt and stops there', () => {
    expect(recall(3, null, -1)).toEqual({ at: 2 });
    expect(recall(3, 1, -1)).toEqual({ at: 0 });
    expect(recall(3, 0, -1)).toBeNull();
  });
  it('walks forward to the draft and stops there', () => {
    expect(recall(3, 1, 1)).toEqual({ at: 2 });
    expect(recall(3, 2, 1)).toEqual({ at: null });
    expect(recall(3, null, 1)).toBeNull();
  });
  it('has nothing to recall before anything was sent', () => expect(recall(0, null, -1)).toBeNull());
});

describe('onEdgeRow', () => {
  const row = 20;
  it('takes Up only from the top row and Down only from the bottom one', () => {
    expect(onEdgeRow(-1, row, row, 3 * row)).toBe(true);
    expect(onEdgeRow(-1, 2 * row, row, 3 * row)).toBe(false);
    expect(onEdgeRow(1, 3 * row, row, 3 * row)).toBe(true);
    expect(onEdgeRow(1, 2 * row, row, 3 * row)).toBe(false);
  });

  // One paragraph wrapped over three rows has no newline in it: the caret on the third row is not on
  // the top one, though no line ends before it.
  it('leaves Up to the caret on a wrapped row below the top one', () => {
    expect(onEdgeRow(-1, 3 * row, row, 3 * row)).toBe(false);
  });
});

describe('caretRowText', () => {
  it('takes the character after the caret, so a caret at a soft wrap counts on the row it shows on', () => {
    expect(caretRowText('one two', 3)).toBe('one ');
  });
  it('stops at the caret before a newline and at the end', () => {
    expect(caretRowText('one\ntwo', 3)).toBe('one');
    expect(caretRowText('one', 3)).toBe('one');
  });
});

describe('sentPrompts', () => {
  it('leaves out a command run with ! and blank prompts', () => {
    const user = (text: string, ran?: true) => ({ kind: 'user' as const, text, images: [], ...(ran ? { ran } : {}) });
    expect(sentPrompts([user('first'), user('! git push', true), user('  '), user('second')])).toEqual(['first', 'second']);
  });
});

describe('promptHistory', () => {
  it('puts the newest conversation and its newest prompt first, each prompt once', () => {
    expect(promptHistory([['fix it', 'ship it'], ['plan', 'fix it']])).toEqual(['ship it', 'fix it', 'plan']);
  });
});

describe('historyRows', () => {
  it('keeps the prompts holding what is typed, in any case, newest first', () => {
    expect(historyRows(['Ship it', 'plan', 'ship the board'], 'SHIP').map((row) => row.choice)).toEqual(['Ship it', 'ship the board']);
  });
  it('shows a prompt of several lines on one and fills the box with it whole', () => {
    expect(historyRows(['one\ntwo'], '')).toEqual([{ name: 'one two', detail: '', choice: 'one\ntwo' }]);
  });
  it('cuts a long prompt short in the row and keeps it whole for the box', () => {
    const long = 'x'.repeat(14000);
    const [row] = historyRows([long], '');
    expect(row?.name.length).toBe(200);
    expect(row?.choice).toBe(long);
  });
});

describe('staleConversations', () => {
  it('reads a new or changed conversation again and leaves an unchanged one', () => {
    const kept = new Map([['same', { lastModified: 1, prompts: ['a'] }], ['moved', { lastModified: 1, prompts: ['b'] }]]);
    const found = [{ sessionId: 'same', lastModified: 1 }, { sessionId: 'moved', lastModified: 2 }, { sessionId: 'new', lastModified: 1 }];
    expect(staleConversations(found, kept)).toEqual(['moved', 'new']);
  });
});

describe('stashDraft', () => {
  it('keeps the newest drafts last, once each, and stashes nothing from an empty box', () => {
    expect(stashDraft(['one', 'two'], 'one')).toEqual(['two', 'one']);
    expect(stashDraft(['one'], '  ')).toEqual(['one']);
    expect(stashDraft(['one'], ' one\n')).toEqual(['one']);
  });
  it('drops the oldest past the limit', () => {
    const full = Array.from({ length: STASH_KEPT }, (_, index) => String(index));
    expect(stashDraft(full, 'new')).toEqual([...full.slice(1), 'new']);
  });
});

describe('stashedText', () => {
  it('stashes the box, or the draft held aside while Up shows an earlier entry', () => {
    expect(stashedText('fix the login redirect', '', null)).toBe('fix the login redirect');
    expect(stashedText('run the tests', 'fix the login redirect', 0)).toBe('fix the login redirect');
  });
});
