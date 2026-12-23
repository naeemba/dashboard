import { describe, expect, it } from 'vitest';
import { askText, pageAction } from './page-actions';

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

describe('askText', () => {
  it('names the page the question came from', () => {
    expect(askText('How?', 'plan.md')).toBe('How?\n\n(Asked from the manager page ~/.dashboard/pages/plan.md.)');
  });
});
