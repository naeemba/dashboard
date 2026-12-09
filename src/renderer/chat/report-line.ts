import { finishedReport } from '../../shared/workers/done-report';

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

// The row is `pane status`'s (status-lines.ts paneRow): id, label, state (and the model it runs on),
// folder, then for a card's pane the card, branch and pull request. The state, and the pull request
// when there is one.
function standing(row: string): string[] {
  const fields = row.split('\t');
  return [(fields[2] ?? '').replace(/ on .*$/, ''), fields[6]?.startsWith('#') ? fields[6] : ''];
}

// The first line with words on it, its markdown marks taken off, up to the end of its first sentence.
function firstSentence(report: string): string {
  for (const each of report.split('\n')) {
    if (each.trimStart().startsWith('```')) continue;
    const line = each.replace(/^\s*(?:#+|[-*+>]|\d+\.)\s+/, '').replace(/\*\*|__|`/g, '').trim();
    if (line !== '') return /^.*?[.!?](?=\s|$)/.exec(line)?.[0] ?? line;
  }
  return '';
}
