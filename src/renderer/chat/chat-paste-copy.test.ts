import { describe, expect, it } from 'vitest';
import { pasteClipboard } from './chat-paste-copy';

const part = '## Steps\n\n- open **the board**\n- press `Enter`';

describe('pasteClipboard', () => {
  it('puts the HTML on the clipboard as rich text, with the markdown as the plain-text fallback', () => {
    const copied = pasteClipboard(part, 'copy-rich');
    expect(copied['text/html']).toContain('<h2 dir="auto">Steps</h2>');
    expect(copied['text/html']).toContain('<strong>the board</strong>');
    expect(copied['text/html']).toContain('<code>Enter</code>');
    expect(copied['text/plain']).toBe(part);
  });

  it('names right to left on every block of an rtl box, so it pastes that way', () => {
    const html = pasteClipboard('Docker نصب شد.\n\n- مورد', 'copy-rich', 'rtl')['text/html'];
    expect(html).toContain('<p dir="rtl">Docker نصب شد.</p>');
    expect(html).toContain('<ul dir="rtl">\n<li>مورد</li>');
  });

  it('puts the markdown alone on the clipboard as markdown', () => {
    expect(pasteClipboard(part, 'copy-markdown')).toEqual({ 'text/plain': part });
  });
});
