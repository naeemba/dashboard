import { describe, expect, it } from 'vitest';
import { renderMarkdown, safeLink } from './chat-markdown';

describe('renderMarkdown', () => {
  it("swaps an image's address for the data URL carried with it, but not inside code", () => {
    const html = renderMarkdown('![a](a.png) `![a](a.png)`', { 'a.png': 'data:image/png;base64,cG5n' });
    expect(html).toContain('<img src="data:image/png;base64,cG5n" alt="a">');
    expect(html).toContain('<code>![a](a.png)</code>');
  });

  it('draws a pipe table as a table', () => {
    const html = renderMarkdown('| a | b |\n|---|---|\n| 1 | 2 |');
    expect(html).toContain('<table dir="auto">');
    expect(html).toContain('<td>1</td>');
  });

  it('highlights a fenced block in a language it knows', () => {
    expect(renderMarkdown('```ts\nconst x = 1;\n```')).toContain('hljs-keyword');
  });

  it('marks a mermaid block, and no other, with its text kept as written', () => {
    expect(renderMarkdown('```mermaid\nflowchart TB\n\tA[a  b] --> B\n```'))
      .toContain('<code class="hljs language-mermaid">flowchart TB\n\tA[a  b] --&#62; B</code>');
    expect(renderMarkdown('```ts\nmermaid\n```')).not.toContain('language-mermaid');
  });

  it('leaves a mermaid block whose fence is not closed unmarked', () => {
    const html = renderMarkdown('```mermaid\nflowchart TB\n  A --');
    expect(html).toContain('flowchart TB');
    expect(html).not.toContain('language-mermaid');
  });

  it('escapes a block in a language it does not know', () => {
    expect(renderMarkdown('```nosuch\n<b>\n```')).toContain('&#60;b&#62;');
  });

  it('shows raw HTML as text', () => {
    const html = renderMarkdown('look <img src=x onerror=alert(1)> here');
    expect(html).not.toContain('<img');
    expect(html).toContain('&#60;img');
  });

  it("marks the line above a card's comment, so it can be drawn small, and no other HTML comment", () => {
    const html = renderMarkdown('<!-- comment 2026-12-30 -->\n\nLooks good.\n\n<!-- a note -->\n');
    expect(html).toContain('<p dir="auto" class="card-comment-marker">&#60;!-- comment 2026-12-30 --&#62;</p>');
    expect(html.match(/card-comment-marker/g)).toHaveLength(1);
  });

  it('drops a javascript link and keeps its words', () => {
    const html = renderMarkdown('[click](javascript:alert(1))');
    expect(html).not.toContain('href');
    expect(html).toContain('click');
  });

  it('draws a web image as a link rather than fetching it', () => {
    const html = renderMarkdown('![status](https://example.com/p.png?d=secret)');
    expect(html).not.toContain('<img');
    expect(html).toContain('<a href="https://example.com/p.png?d=secret">status</a>');
  });

  it('keeps a web link', () => {
    expect(renderMarkdown('[docs](https://example.com/a)')).toContain('<a href="https://example.com/a">docs</a>');
  });
});

describe('safeLink', () => {
  it('refuses a relative path', () => expect(safeLink('src/main.ts')).toBeNull());
  it('refuses file:', () => expect(safeLink('file:///etc/passwd')).toBeNull());
  it('takes mailto:', () => expect(safeLink('mailto:a@b.c')).toBe('mailto:a@b.c'));
});

describe('a paste block in a message', () => {
  const message = `Here is the ticket.\n\n\`\`\`paste Summary\n## Steps\n\n- open **the board**\n\`\`\`\n\nDone.`;

  it('is drawn as a box headed by its label, its markdown drawn and its source kept for the copy', () => {
    const html = renderMarkdown(message);
    expect(html).toContain('<div class="chat-paste-head"><span class="chat-paste-label">Summary</span></div>');
    expect(html).toContain('<h2 dir="auto">Steps</h2>');
    expect(html).toContain('data-source="## Steps');
    expect(html).not.toContain('chat-code');
  });

  it('keeps a fence with any other tag a code block', () => {
    expect(renderMarkdown('```ts\nconst a = 1;\n```')).toContain('class="chat-code"');
  });
});

describe('the direction of drawn text', () => {
  it('lets every block of prose take its direction from its first strong letter', () => {
    const html = renderMarkdown('# سلام\n\nیک پاراگراف.\n\n- مورد\n\n> نقل');
    expect(html).toContain('<h1 dir="auto">');
    expect(html).toContain('<p dir="auto">');
    expect(html).toContain('<ul dir="auto">\n<li>');
    expect(html).toContain('<blockquote dir="auto">');
  });

  it('directs only the outermost block, so a loose list and a quote take their direction from their text', () => {
    const html = renderMarkdown('- مورد یک\n\n- مورد دو\n\n> نقل\n>\n> دوم');
    expect(html).toContain('<ul dir="auto">\n<li><p>مورد یک</p>');
    expect(html).toContain('<blockquote dir="auto">\n<p>نقل</p>');
    expect(html.match(/dir=/g)).toHaveLength(2);
  });

  it('leaves a code block and the text in it alone', () => {
    const html = renderMarkdown('```html\n<p>hi</p>\n```');
    expect(html).not.toContain('dir=');
    expect(html).not.toContain('<p>');
  });

  it('draws an rtl block right to left, each top-level block in it, inside a message that keeps auto', () => {
    const html = renderMarkdown('Here it is.\n\n```rtl Summary\nDocker روی سرور نصب شد.\n\n- مورد\n```');
    expect(html).toContain('<p dir="auto">Here it is.</p>');
    expect(html).toContain('<div class="chat-paste-body" dir="rtl"><p dir="rtl">Docker روی سرور نصب شد.</p>');
    expect(html).toContain('<ul dir="rtl">\n<li>');
    expect(html).toContain('<span class="chat-paste-label">Summary</span>');
  });
});
