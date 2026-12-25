// A gap row ('…') stands for unchanged lines left out, and has no text of its own.
export type DiffLine = { sign: ' ' | '-' | '+' | '…'; text: string };

// The lines that changed, each run of them with the one unchanged line either side. Lines the two
// sides open and close with are kept as they are; a longest common subsequence of the lines between
// decides what else stayed, so two edits far apart show as two runs, with a gap row standing for the
// unchanged lines dropped between them. A gap of one line shows that line instead, at the same cost.
export function lineDiff(before: string, after: string): DiffLine[] {
  const old = before.split('\n');
  const next = after.split('\n');
  let start = 0;
  while (start < old.length && start < next.length && old[start] === next[start]) start++;
  let end = 0;
  while (end < old.length - start && end < next.length - start && old[old.length - 1 - end] === next[next.length - 1 - end]) end++;
  const same = (text: string): DiffLine => ({ sign: ' ', text });
  const lines = [
    ...old.slice(0, start).map(same),
    ...middleDiff(old.slice(start, old.length - end), next.slice(start, next.length - end)),
    ...old.slice(old.length - end).map(same),
  ];
  const changedAt = lines.map((line) => line.sign !== ' ');
  const nearChange = (index: number) => changedAt[index - 1] || changedAt[index] || changedAt[index + 1];
  const shownAt = (index: number) => nearChange(index) || (nearChange(index - 1) && nearChange(index + 1));
  const shown: DiffLine[] = [];
  lines.forEach((line, index) => {
    if (!shownAt(index)) return;
    if (shown.length > 0 && !shownAt(index - 1)) shown.push(gap);
    shown.push(line);
  });
  return shown;
}

export const gap: DiffLine = { sign: '…', text: '' };

// The changed middle of an edit, line by line.
// ponytail: the LCS table is old × new lines, so past a million cells the middle shows as all removed
// then all added rather than freeze the pane; Myers' diff if huge edits need reading.
function middleDiff(old: string[], next: string[]): DiffLine[] {
  if (old.length * next.length > 1_000_000) {
    return [
      ...old.map((text): DiffLine => ({ sign: '-', text })),
      ...next.map((text): DiffLine => ({ sign: '+', text })),
    ];
  }
  const common = Array.from({ length: old.length + 1 }, () => new Array<number>(next.length + 1).fill(0));
  for (let oldIndex = old.length - 1; oldIndex >= 0; oldIndex--) {
    for (let nextIndex = next.length - 1; nextIndex >= 0; nextIndex--) {
      common[oldIndex][nextIndex] = old[oldIndex] === next[nextIndex] ? common[oldIndex + 1][nextIndex + 1] + 1 : Math.max(common[oldIndex + 1][nextIndex], common[oldIndex][nextIndex + 1]);
    }
  }
  const lines: DiffLine[] = [];
  let oldIndex = 0;
  let nextIndex = 0;
  while (oldIndex < old.length || nextIndex < next.length) {
    if (oldIndex < old.length && nextIndex < next.length && old[oldIndex] === next[nextIndex]) {
      lines.push({ sign: ' ', text: old[oldIndex] });
      oldIndex++;
      nextIndex++;
    } else if (nextIndex === next.length || (oldIndex < old.length && common[oldIndex + 1][nextIndex] >= common[oldIndex][nextIndex + 1])) {
      lines.push({ sign: '-', text: old[oldIndex++] });
    } else {
      lines.push({ sign: '+', text: next[nextIndex++] });
    }
  }
  return lines;
}
