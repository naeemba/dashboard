import { describe, expect, it } from 'vitest';
import { splitFrontMatter } from './front-matter';

describe('splitFrontMatter', () => {
  it('draws each field as a name and its value, and leaves the text under them', () => {
    const { fields, body } = splitFrontMatter('---\ntitle: Release <b>\nversion: 1.10\n---\n# Hello\n');
    expect(fields).toContain('<dt>title</dt><dd dir="auto">Release &#60;b&#62;</dd>');
    expect(fields).toContain('<dt>version</dt><dd dir="auto">1.10</dd>');
    expect(body).toBe('# Hello\n');
  });

  it('draws a list as tags', () => {
    const { fields } = splitFrontMatter('---\nlabels: [board, drawer]\n---\n');
    expect(fields).toContain('<span class="doc-field-tag">board</span><span class="doc-field-tag">drawer</span>');
  });

  it('shows fields that do not parse as written', () => {
    const { fields, body } = splitFrontMatter('---\ntitle: [open\n---\n# Hello\n');
    expect(fields).toBe('<pre class="chat-code">title: [open</pre>');
    expect(body).toBe('# Hello\n');
  });

  it('leaves a file with no fields as it is', () => {
    expect(splitFrontMatter('# Hello\n')).toEqual({ fields: '', body: '# Hello\n' });
  });
});
