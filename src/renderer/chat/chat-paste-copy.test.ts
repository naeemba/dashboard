import { describe, expect, it } from 'vitest';
import { pasteClipboard } from './chat-paste-copy';

const part = '## Steps\n\n- open **the board**\n- press `Enter`';

describe('pasteClipboard', () => {
  it('puts the HTML on the clipboard as rich text, with the markdown as the plain-text fallback', () => {
    const copied = pasteClipboard(part, 'copy-rich');
    expect(copied['text/html']).toContain('<h2>Steps</h2>');
    expect(copied['text/html']).toContain('<strong>the board</strong>');
    expect(copied['text/html']).toContain('<code>Enter</code>');
    expect(copied['text/plain']).toBe(part);
  });

  it('puts the markdown alone on the clipboard as markdown', () => {
    expect(pasteClipboard(part, 'copy-markdown')).toEqual({ 'text/plain': part });
  });
});
