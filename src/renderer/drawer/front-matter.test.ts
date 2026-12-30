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
    expect(fields).toBe('<pre class="chat-code"><code>title: [open</code></pre>');
    expect(body).toBe('# Hello\n');
  });

  it('reads fields with Windows line endings', () => {
    const { fields, body } = splitFrontMatter('---\r\ntitle: Release\r\nversion: 1.10\r\n---\r\n# Hello\r\n');
    expect(fields).toBe('<dl class="doc-fields"><dt>title</dt><dd dir="auto">Release</dd><dt>version</dt><dd dir="auto">1.10</dd></dl>');
    expect(body).toBe('# Hello\r\n');
  });

  it.each(['key:', 'key: null', 'key: []'])('says a field with no value is empty: %s', (line) => {
    expect(splitFrontMatter(`---\n${line}\n---\n`).fields).toContain('<dd dir="auto"><span class="doc-field-empty">empty</span></dd>');
  });

  it('says a blank item of a list is empty, inside its tag', () => {
    const { fields } = splitFrontMatter('---\nlabels:\n  - board\n  -\n---\n');
    expect(fields).toContain('<span class="doc-field-tag">board</span><span class="doc-field-tag"><span class="doc-field-empty">empty</span></span>');
  });

  it.each([
    ['a nested map', 'metadata:\n  type: project\n  version: 1.10', 'type: project\nversion: 1.10'],
    ['a list of maps', 'steps:\n  - name: build\n  - name: test', '- name: build\n- name: test'],
    ['a block of lines', 'notes: |\n  one\n  two', 'one\ntwo'],
  ])('draws %s as typed, without a last newline', (_name, source, drawn) => {
    expect(splitFrontMatter(`---\n${source}\n---\n`).fields).toContain(`<dd dir="auto">${drawn}</dd>`);
  });

  it('draws no fields for an empty block, and keeps all the text under it', () => {
    const body = '# Hello\n\nNote: text here\n\n---\nmore';
    expect(splitFrontMatter(`---\n---\n${body}`)).toEqual({ fields: '', body });
  });

  it.each([
    '# Hello\n',
    '---\n\nWarning: read this first.\n\n---\n',
    '---\n\nHello there: a [link](x) and more.\n\nSecond paragraph.\n\n---\n',
    '---\nJust prose.\n---\nmore',
  ])('leaves a file with no fields as it is: %j', (text) => {
    expect(splitFrontMatter(text)).toEqual({ fields: '', body: text });
  });
});
