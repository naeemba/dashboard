import { PANE_ID_SOURCE } from '../../shared/panes/terminals';
import { PANE_ADDRESS } from '../../shared/workers/pane-link';
import { FINISHED, REPORT, ROW, escape } from '../../shared/workers/done-report';

// A finished worker's notice (doneReport) as the one line the Claude screen folds it to: the worker,
// its pane, where it stands, and its report's first sentence. Unfolded, the notice reads whole. Only
// the drawing changes: main is sent the notice as it was. Any other notice, a stop or a stall, is
// left as it is, so a warning is never folded out of sight.

const FINISHED_NOTICE = new RegExp(`^(\\S+) in pane (${PANE_ID_SOURCE}) \\(${PANE_ADDRESS.source}\\) `
  + `${escape(FINISHED)} ${escape(ROW)}(.*)\\. ${escape(REPORT)}[^\\n]*\\n\\n([\\s\\S]*)$`);

export function reportLine(text: string): string | null {
  const found = FINISHED_NOTICE.exec(text);
  if (found === null) return null;
  const [, name, pane, , row, report] = found;
  const sentence = firstSentence(report);
  return [name, `pane ${pane}`, standing(row)].filter(Boolean).join(' · ') + (sentence === '' ? '' : ` — ${sentence}`);
}

// The row is `pane status`'s (status-lines.ts paneRow): id, label, state (and the model it runs on),
// folder, then for a card's pane the card, branch and pull request. The state, and the pull request
// when there is one.
function standing(row: string): string {
  const fields = row.split('\t');
  const state = (fields[2] ?? '').replace(/ on .*$/, '');
  const pull = fields[6]?.startsWith('#') ? fields[6] : '';
  return [state, pull].filter(Boolean).join(' · ');
}

// The first line with words on it, its markdown marks taken off, up to the end of its first sentence.
function firstSentence(report: string): string {
  const line = report.split('\n')
    .filter((each) => !each.trimStart().startsWith('```'))
    .map((each) => each.replace(/^\s*(?:#+|[-*+>]|\d+\.)\s+/, '').replace(/\*\*|__|`/g, '').trim())
    .find((each) => each !== '') ?? '';
  return /^.*?[.!?](?=\s|$)/.exec(line)?.[0] ?? line;
}
