import { describe, expect, it } from 'vitest';
import { pasteClipboard } from './chat-paste-copy';
import { renderMarkdown } from './chat-markdown';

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

describe('a paste block in a message', () => {
  const message = `Here is the ticket.\n\n\`\`\`paste Summary\n${part}\n\`\`\`\n\nDone.`;

  it('is drawn as a box headed by its label, its markdown drawn and its source kept for the copy', () => {
    const html = renderMarkdown(message);
    expect(html).toContain('<div class="chat-paste-head"><span class="chat-paste-label">Summary</span></div>');
    expect(html).toContain('<h2>Steps</h2>');
    expect(html).toContain('data-source="## Steps');
    expect(html).not.toContain('chat-code');
  });

  it('keeps a fence with any other tag a code block', () => {
    expect(renderMarkdown('```ts\nconst a = 1;\n```')).toContain('class="chat-code"');
  });
});
