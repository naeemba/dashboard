// What `pnpm lint` holds a markdown file to: no line wider than WIDTH columns. A review round spent
// rewrapping by hand is a round a machine could have saved. The entry is scripts/markdown-step.mjs.

import { marked } from 'marked';

export const WIDTH = 100;

// Lines that cannot be rewrapped without changing what they say: a code block (fenced, indented, or a
// front matter block of settings), a heading, a table row, a line holding a URL.
const FENCE = /^\s*(`{3,}|~{3,})/;
const INDENTED = /^( {4}|\t)/;
const EXEMPT = /^\s*(\||#)|https?:\/\//;

// The files held to it: every tracked markdown file but the board's (people's text, written by the app
// and the board command) and CHANGELOG.md (written by the release from the pull requests' notes).
export function checkedFile(file) {
  return file.endsWith('.md') && !file.startsWith('.dashboard/') && file !== 'CHANGELOG.md';
}

// Which of `lines` are code, by index: a fence and what it holds, an indented code block, front
// matter. Every markdown check skips them, since a code block quotes text rather than saying it.
export function codeLines(lines) {
  const code = [];
  let fence = null;
  // An indented code block starts after a blank line; a list item's indented second line is prose.
  let indentedCode = false;
  let frontMatter = lines[0] === '---';
  lines.forEach((line, index) => {
    if (frontMatter) {
      frontMatter = index === 0 || line !== '---';
      code.push(true);
      return;
    }
    // A blank line keeps the block as it was.
    if (line.trim() !== '') {
      indentedCode = !fence && INDENTED.test(line) && (indentedCode || lines[index - 1]?.trim() === '');
    }
    const marker = line.match(FENCE)?.[1];
    const inFence = Boolean(fence || marker);
    if (marker && !fence) fence = marker;
    else if (marker && marker[0] === fence[0] && marker.length >= fence.length) fence = null;
    code.push(inFence || indentedCode);
  });
  return code;
}

// A line's width in characters, the unit of the limit.
const width = (text) => [...text].length;
// Whether a line is held to the width at all: neither code (`isCode`, from codeLines) nor exempt.
const checkedLine = (line, isCode) => !isCode && !EXEMPT.test(line);

// The lines of `text` wider than `limit`, each as its 1-based number and its width in characters.
export function longLines(text, limit = WIDTH) {
  const lines = text.split(/\r?\n/);
  const code = codeLines(lines);
  const found = [];
  lines.forEach((line, index) => {
    const length = width(line);
    if (checkedLine(line, code[index]) && length > limit) found.push({ line: index + 1, length });
  });
  return found;
}

// A line no rewrap joins or splits, beyond the exempt ones: a thematic break or setext underline,
// and an HTML block.
const NOT_PROSE = /^\s*(<|([-*_=])(\s*\2){2,}\s*$)/;
// Whether rewrap ever touches `line`, a line longLines names: not when it is HTML or a break, which
// only a hand can shorten.
export const rewrappable = (line) => !NOT_PROSE.test(line);
// What shortens `line`, a long line of `file`: rewrap, unless it never touches the line or, when
// `fixed`, it already ran and left the line long. Either way only a hand can.
export function remedy(line, fixed, file) {
  if (!rewrappable(line)) return 'a line rewrap leaves alone (HTML or a break): shorten it by hand';
  if (fixed) {
    return 'rewrap could not shorten it (a word too wide, a marker that could not start the next line, '
      + 'or a refill that would render differently)';
  }
  return `rewrap: node scripts/markdown-step.mjs --fix ${file}`;
}
// What heads a line of a paragraph: its indent and blockquote marks, then on its first line a list
// item's marker.
const LEAD = /^[ \t]*(>[ \t]?)*/;
const leadOf = (line) => line.match(LEAD)[0];
const ITEM_MARKER = String.raw`[-*+]|\d{1,9}[.)]`;
const ITEM = new RegExp(`^(${ITEM_MARKER})[ \\t]+`);
// A line ending on two spaces or a backslash breaks there, so the paragraph ends with it.
const HARD_BREAK = /( {2}|\\)$/;
// A word, where an inline code span counts as one, spaces and all: a rewrap never splits one.
const WORD = /(?:(`+).*?\1(?!`)|`+|[^\s`])+/g;
// A word markdown would read as a marker at the head of a line: a list item, a heading, a quote, a
// table row, an HTML block, a setext underline. A rewrap never starts a line on one.
const MARKER = new RegExp(`^(${ITEM_MARKER}|#{1,6}|[>|<].*|=+|-+)$`);

// `words` filled greedily into lines of at most `limit` columns, the first headed by `first` and the
// rest by `rest`. A word wider than the limit gets a line of its own, still too wide.
function fill(words, first, rest, limit) {
  const lines = [];
  let prefix = first;
  let line = [];
  for (const word of words) {
    if (line.length > 0 && width(`${prefix}${line.join(' ')} ${word}`) > limit) {
      // A marker goes down with the words before it, back to one that is not a marker itself.
      let split = line.length;
      if (MARKER.test(word)) {
        split -= 1;
        while (split > 0 && MARKER.test(line[split])) split -= 1;
      }
      // A marker that could not start the next line stays on this one, too wide, so the check names it.
      if (split === 0) {
        line.push(word);
        continue;
      }
      lines.push(prefix + line.slice(0, split).join(' '));
      prefix = rest;
      line = line.slice(split);
    }
    line.push(word);
  }
  lines.push(prefix + line.join(' '));
  return lines;
}

// What `lines` render to, with the whitespace outside a code block run together: a rewrap moves only
// line breaks, which render as spaces, so a rewrap that changes this changes what the reader sees.
function render(lines) {
  return marked.parse(lines.join('\n')).split(/(<pre>[\s\S]*?<\/pre>)/)
    .map((part, index) => (index % 2 === 1 ? part : part.replace(/\s+/g, ' '))).join('');
}

// `text` with each paragraph holding a line over `limit` refilled to it from that line on, the rest
// as it was, so a diff shows only the lines that had to move: code, headings, tables, lines with a
// URL, and each list item's marker and indent stay where they are. A refill that would change how
// the file renders (a quote, a table or a heading it cannot see as one) is left undone. What longLines
// would still name after it is a line rewrap leaves alone (not `rewrappable`), a word too wide for
// any line, a marker that could not start the next line (one ending a line of a single word and
// markers), or a paragraph whose refill would render differently.
export function rewrap(text, limit = WIDTH) {
  const newline = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text.split(/\r?\n/);
  const code = codeLines(lines);
  const prose = (index) => index < lines.length && lines[index].trim() !== ''
    && checkedLine(lines[index], code[index]) && !NOT_PROSE.test(lines[index]);
  const startsItem = (line) => ITEM.test(line.slice(leadOf(line).length));
  const out = [];
  const rendered = render(lines);
  let start = 0;
  while (start < lines.length) {
    if (!prose(start)) {
      out.push(lines[start]);
      start += 1;
      continue;
    }
    let end = start + 1;
    while (prose(end) && !startsItem(lines[end]) && !HARD_BREAK.test(lines[end - 1])) end += 1;
    const paragraph = lines.slice(start, end);
    const from = paragraph.findIndex((line) => width(line) > limit);
    if (from === -1) {
      out.push(...paragraph);
    } else {
      const refilled = paragraph.slice(from);
      const lead = leadOf(refilled[0]);
      const item = from === 0 ? (refilled[0].slice(lead.length).match(ITEM)?.[0] ?? '') : '';
      const first = lead + item;
      const rest = (refilled[1] && leadOf(refilled[1])) ?? lead + ' '.repeat(item.length);
      const words = refilled.map((line, index) => line.slice(index === 0 ? first.length : leadOf(line).length))
        .join(' ').match(WORD) ?? [];
      const filled = fill(words, first, rest, limit);
      if (paragraph.at(-1).endsWith('  ')) filled[filled.length - 1] += '  ';
      const refilledRender = render([...out, ...paragraph.slice(0, from), ...filled, ...lines.slice(end)]);
      if (refilledRender === rendered) out.push(...paragraph.slice(0, from), ...filled);
      else out.push(...paragraph);
    }
    start = end;
  }
  return out.join(newline);
}
