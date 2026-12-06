// `browser read --find`: only the blocks of the page that match, each under its nearest heading with
// a block either side, so an agent after one fact spends its tokens on that fact and not the page.
// It works on the markdown readPage makes, a block a line: a paragraph, a list item, a table row.
import vm from 'node:vm';
import type { Refused } from '../../shared/app/bridge';
import { failureText } from '../../shared/errors/failure';
import { cutToTokens, estimateTokens, pageBody, pageHeader, SHORT_NOTE, type ReaderPage, type Reading } from './page-reader';

// Text is found anywhere in a block, in any case; `/source/flags` is a regular expression, in any
// case too, only when what follows the last slash is flags, so a path such as /jobs/apply is text.
// g and y are dropped: they make a pattern remember where it last matched.
export function findPattern(typed: string): RegExp | Refused {
  if (typed.trim() === '') return { refused: '--find takes the text or /regex/ to look for' };
  const slashed = /^\/(.+)\/([dgimsuvy]*)$/s.exec(typed);
  if (slashed === null) return new RegExp(typed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  try {
    return new RegExp(slashed[1], [...new Set(`${slashed[2].replace(/[gy]/g, '')}i`)].join(''));
  } catch (error: unknown) {
    return { refused: `--find ${typed} is not a regular expression: ${failureText(error)}` };
  }
}

export type Found = Reading & { matches: number; pageTokens: number };

// A pattern that backtracks without end, (a+)+ on a long line, would hold the app's main process and
// every pane with it, so the lines are tested in a context the time limit stops.
const FIND_TIMEOUT_MS = 200;
export function matchingLines(lines: readonly string[], pattern: RegExp, timeout = FIND_TIMEOUT_MS): boolean[] | null {
  try {
    return vm.runInNewContext('lines.map((line) => pattern.test(line))', { lines, pattern }, { timeout }) as boolean[];
  } catch {
    return null;
  }
}

const HEADING = /^#{1,6} /;

// The matching blocks with a neighbour either side from their own section, under the section's
// heading; '…' where blocks between two shown ones were left out. A fence line is no block: a match
// inside code shows its line alone, and a `# ` comment inside code is no heading. Shown code lines
// get a fence of their own around them, so a `# ` comment in them does not read as a heading.
// ponytail: a block is a line, so a long paragraph is shown whole; split by sentence if that costs.
export function findInPage(page: ReaderPage, typed: string, pattern: RegExp, maxTokens: number): Found | Refused {
  const header = pageHeader(page);
  const body = pageBody(page);
  const pageTokens = estimateTokens(`${header}\n\n${body}`);
  let fenced = false;
  const blocks = body.split('\n').flatMap((line) => {
    if (line.startsWith('```')) fenced = !fenced;
    else if (line.trim() !== '') return [{ line, fenced, heading: !fenced && HEADING.test(line) }];
    return [];
  });
  const lines = blocks.map((block) => block.line);
  const hits = matchingLines(lines, pattern);
  if (hits === null) return { refused: `--find ${typed} took over ${FIND_TIMEOUT_MS} ms on this page; try a simpler pattern` };
  let heading = -1;
  const sectionOf = blocks.map((block, at) => (block.heading ? (heading = at) : heading));
  const shown = new Set<number>();
  hits.forEach((hit, at) => {
    if (!hit) return;
    for (const near of [at - 1, at, at + 1]) if (sectionOf[near] === sectionOf[at]) shown.add(near);
  });
  const out: string[] = [];
  let open = false; // inside a fence printed around shown code lines
  const push = (text: string, code = false): void => {
    if (code !== open) out.push('```');
    open = code;
    out.push(text);
  };
  let last = -2; // no line: its section is undefined, so the first shown line opens one
  for (const at of [...shown].sort((a, b) => a - b)) {
    const section = sectionOf[at];
    if (sectionOf[last] !== section) {
      push('');
      if (section >= 0 && !shown.has(section)) for (const line of at > section + 1 ? [lines[section], '…'] : [lines[section]]) push(line);
    } else if (at !== last + 1) push('…');
    push(lines[at], blocks[at].fenced);
    last = at;
  }
  if (open) out.push('```');
  const matches = hits.filter(Boolean).length;
  return { ...cutToTokens(`${header}\n${out.join('\n')}`.trimEnd(), maxTokens), matches, pageTokens };
}

// What `browser read --find` prints: how many blocks matched and that the rest was left out, first.
export function foundText(id: number, found: Found, typed: string, maxTokens: number, short = false): string {
  const note = short ? SHORT_NOTE : '';
  if (found.matches === 0) return `tab ${id}: no match for ${typed} in ~${found.pageTokens} tokens${note}\n\n${found.text}`;
  const count = `${found.matches} ${found.matches === 1 ? 'match' : 'matches'} for ${typed}`;
  const spent = found.cut
    ? `~${maxTokens} of ~${found.tokens} tokens; cut, so --max-tokens or a narrower --find for the rest`
    : `~${found.tokens} tokens`;
  return `tab ${id}: ${count}, ${spent}; the rest of the page's ~${found.pageTokens} left out${note}\n\n${found.text}`;
}
