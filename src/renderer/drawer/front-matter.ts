import { parse } from 'yaml';
import { escapeHtml } from '../../shared/app/escape-html';
import { isRecord } from '../../shared/app/is-record';

const FRONT_MATTER = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;

function textOf(value: unknown): string {
  return escapeHtml(typeof value === 'string' ? value : JSON.stringify(value));
}

function valueHtml(value: unknown): string {
  if (value === '' || value === 'null') return '<span class="doc-field-empty">empty</span>';
  if (Array.isArray(value)) return value.map((item) => `<span class="doc-field-tag">${textOf(item)}</span>`).join('');
  return textOf(value);
}

// The fields on top of a markdown file as HTML, and the text under them. Fields that do not parse are
// shown as written. A file that opens on a `---` rule over prose has no fields.
export function splitFrontMatter(text: string): { fields: string; body: string } {
  const match = FRONT_MATTER.exec(text);
  if (match === null) return { fields: '', body: text };
  const body = text.slice(match[0].length);
  try {
    // failsafe keeps a value as it was typed: `version: 1.10` is not 1.1.
    const parsed: unknown = parse(match[1], { schema: 'failsafe', logLevel: 'error' });
    if (!isRecord(parsed)) return { fields: '', body: text };
    const rows = Object.entries(parsed).map(([name, value]) => `<dt>${escapeHtml(name)}</dt><dd dir="auto">${valueHtml(value)}</dd>`);
    return { fields: `<dl class="doc-fields">${rows.join('')}</dl>`, body };
  } catch {
    return { fields: `<pre class="chat-code">${escapeHtml(match[1])}</pre>`, body };
  }
}
