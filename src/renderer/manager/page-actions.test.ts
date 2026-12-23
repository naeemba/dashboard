import { describe, expect, it } from 'vitest';
import { askText, isDrag, pageAction, rowKeys } from './page-actions';

describe('pageAction', () => {
  it('ticks an open item with its question, and unticks a done one without it', () => {
    expect(pageAction({ action: 'tick', line: '4', checked: 'false', ask: 'How?' })).toEqual({ kind: 'tick', line: 4, checked: true, ask: 'How?' });
    expect(pageAction({ action: 'tick', line: '4', checked: 'true', ask: 'How?' })).toEqual({ kind: 'tick', line: 4, checked: false, ask: null });
  });

  it('asks, and opens a project, a page or an address', () => {
    expect(pageAction({ action: 'ask', ask: 'Draft notes' })).toEqual({ kind: 'ask', text: 'Draft notes' });
    expect(pageAction({ action: 'open', open: 'project:dashboard' })).toEqual({ kind: 'open', target: { project: 'dashboard' } });
    expect(pageAction({ action: 'open', open: 'page:plan' })).toEqual({ kind: 'open', target: { page: 'plan' } });
    expect(pageAction({ action: 'open', open: 'https://example.com' })).toEqual({ kind: 'open', target: { url: 'https://example.com' } });
  });

  it('does nothing for anything else', () => {
    expect(pageAction({ action: 'open', open: 'file:///etc/passwd' })).toEqual({ kind: 'none' });
    expect(pageAction({})).toEqual({ kind: 'none' });
  });
});

describe('isDrag', () => {
  it('takes a hand moving a little in a click for no drag, and a move either way for one', () => {
    expect(isDrag({ x: 100, y: 50 }, { x: 102, y: 48 })).toBe(false);
    expect(isDrag({ x: 100, y: 50 }, { x: 80, y: 50 })).toBe(true);
    expect(isDrag({ x: 100, y: 50 }, { x: 100, y: 70 })).toBe(true);
  });
});

describe('rowKeys', () => {
  const land = { data: { action: 'tick', line: '2', checked: 'false' }, text: 'Land #727' };

  it('keeps a row its key as it moves down and is ticked', () => {
    const before = rowKeys([land]);
    const after = rowKeys([{ ...land, text: 'Update the changelog' }, { data: { action: 'tick', line: '3', checked: 'true' }, text: 'Land #727 ' }]);
    expect(after.indexOf(before[0])).toBe(1);
  });

  it('tells apart two rows that read the same, by what they do or by their order', () => {
    const keys = rowKeys([{ data: { action: 'ask', ask: 'one' }, text: 'Ask' }, { data: { action: 'ask', ask: 'two' }, text: 'Ask' }, land, land]);
    expect(new Set(keys).size).toBe(4);
  });
});

describe('askText', () => {
  it('names the page the question came from', () => {
    expect(askText('How?', 'plan.md')).toBe('How?\n\n(Asked from the manager page ~/.dashboard/pages/plan.md.)');
  });
});
