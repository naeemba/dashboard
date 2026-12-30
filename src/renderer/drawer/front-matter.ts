import { parse, stringify } from 'yaml';
import { escapeHtml } from '../../shared/app/escape-html';
import { isRecord } from '../../shared/app/is-record';

// A blank line under the opening `---` makes it a rule over prose, never fields. The fields are matched
// lazily, so an empty block ends at its own `---` and not at the next rule in the text.
const FRONT_MATTER = /^---\r?\n(?![ \t]*\r?\n)(?:([\s\S]*?)\r?\n)??---[ \t]*(?:\r?\n|$)/;

// failsafe keeps a value as it was typed: `version: 1.10` is not 1.1.
const YAML_OPTIONS = { schema: 'failsafe', logLevel: 'error', lineWidth: 0 } as const;

function textOf(value: unknown): string {
  const text = typeof value === 'string' ? value : stringify(value, YAML_OPTIONS);
  return escapeHtml(text.replace(/\n+$/, ''));
}

function isEmpty(value: unknown): boolean {
  return value === null || value === '' || value === 'null' || (Array.isArray(value) && value.length === 0);
}

function valueHtml(value: unknown): string {
  if (isEmpty(value)) return '<span class="doc-field-empty">empty</span>';
  // A list holding a map or a list is drawn as YAML: a tag is one line.
  if (Array.isArray(value) && value.every((item) => typeof item !== 'object' || item === null)) {
    return value.map((item) => `<span class="doc-field-tag">${valueHtml(item)}</span>`).join('');
  }
  return textOf(value);
}

// The fields on top of a markdown file as HTML, and the text under them. Fields that do not parse are
// shown as written. A file that opens on a `---` rule over prose has no fields.
export function splitFrontMatter(text: string): { fields: string; body: string } {
  const match = FRONT_MATTER.exec(text);
  if (match === null) return { fields: '', body: text };
  const body = text.slice(match[0].length);
  if (match[1] === undefined) return { fields: '', body };
  try {
    const parsed: unknown = parse(match[1], YAML_OPTIONS);
    if (!isRecord(parsed)) return { fields: '', body: text };
    const rows = Object.entries(parsed).map(([name, value]) => `<dt>${escapeHtml(name)}</dt><dd dir="auto">${valueHtml(value)}</dd>`);
    return { fields: `<dl class="doc-fields">${rows.join('')}</dl>`, body };
  } catch {
    return { fields: `<pre class="chat-code"><code>${escapeHtml(match[1])}</code></pre>`, body };
  }
}
