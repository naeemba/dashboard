import { lexer, type Token, type Tokens } from 'marked';
import { finishedReport, workerNotice } from '../../shared/workers/done-report';
import { heldNotices } from '../../shared/chat/held-notices';

// A finished worker's notice (doneReport) as the one line the Claude screen folds it to: the worker,
// its pane, where it stands, and its report's first sentence. Unfolded, the notice reads whole. Only
// the drawing changes: main is sent the notice as it was. Any other notice, a stop or a stall, is
// left as it is, so a warning is never folded out of sight.
export function reportLine(text: string): string | null {
  const found = finishedReport(text);
  if (found === null) return null;
  const sentence = firstSentence(found.report);
  return [found.name, `pane ${found.pane}`, ...standing(found.row)].filter(Boolean).join(' · ')
    + (sentence === '' ? '' : ` — ${sentence}`);
}

// Any notice that wakes main on one line, for the summary view's row of notices that came together: a
// finished worker's as reportLine folds it, a stopped or stalled worker's as its worker, pane and what
// befell it (why its session ended, when it ended on its own), and the app's held block as its notices.
export function noticeLine(text: string): string {
  const report = reportLine(text);
  if (report !== null) return report;
  const held = heldNotices(text);
  if (held !== null) return held.join('; ');
  const worker = workerNotice(text);
  if (worker === null) return firstSentence(text);
  const befell = worker.ended === undefined ? firstSentence(worker.rest) : `session ended: ${worker.ended}`;
  return `${worker.name} · pane ${worker.pane} — ${befell}`;
}

// The row is `pane status`'s (status-lines.ts paneRow): id, label, state (and the model it runs on),
// folder, then for a card's pane the card, branch and pull request. The state, and the pull request
// when there is one.
function standing(row: string): string[] {
  const fields = row.split('\t');
  return [(fields[2] ?? '').replace(/ on .*$/, ''), fields[6]?.startsWith('#') ? fields[6] : ''];
}

// The first sentence of the report's first prose: a paragraph, a heading, a list's first item or a
// quote, read as plain text. A code block, a table or a rule before it is passed over, since the
// folded line is for what the worker says, not what it quotes. A list item or a quote is read the
// same way, by its own first prose, so a sub-list or a second paragraph never runs into it.
function firstSentence(report: string): string {
  const line = firstProse(lexer(report)).replace(/\s+/g, ' ').trim();
  return /^.*?[.!?](?=\s|$)/.exec(line)?.[0] ?? line;
}

const PROSE = new Set(['paragraph', 'heading', 'list', 'blockquote', 'text']);

function firstProse(tokens: Token[]): string {
  const first = tokens.find((token) => PROSE.has(token.type));
  return first === undefined ? '' : plainText(first);
}

function plainText(token: Token): string {
  if (token.type === 'list') return plainText((token as Tokens.List).items[0]);
  if (token.type === 'list_item' || token.type === 'blockquote') {
    return firstProse((token as Tokens.ListItem | Tokens.Blockquote).tokens);
  }
  if (token.type === 'html') return '';
  if ('tokens' in token && token.tokens) return token.tokens.map(plainText).join('');
  return 'text' in token ? token.text : '';
}
