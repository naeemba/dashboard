import type { Refused } from '../app/bridge';

// A page as main hands it over: its file's name in ~/.dashboard/pages and its text.
export type PageFile = { file: string; text: string };

// general.md is the first tab, the rest by name.
export const GENERAL_FILE = 'general.md';

export function pageOrder(files: readonly string[]): string[] {
  return [...files].sort((first, second) => {
    if (first === GENERAL_FILE || second === GENERAL_FILE) return first === GENERAL_FILE ? -1 : 1;
    return first.localeCompare(second);
  });
}

// A page's file name, never a path: the tick writes only inside the pages folder.
export const isPageFile = (file: string): boolean => /^[^/\\]+\.md$/.test(file) && !file.startsWith('.');

// A GFM task item's line, its mark the one group.
const TASK_LINE = /^(\s*(?:[-*+]|\d+[.)])\s+\[)([ xX])(\])/;

// The page with the task item on `line` (zero-based) ticked or unticked. Refused when that line is no
// longer a task item: the file changed since the screen drew it.
export function tickLine(text: string, line: number, checked: boolean): string | Refused {
  const lines = text.split('\n');
  const found = lines[line];
  if (found === undefined || !TASK_LINE.test(found)) return { refused: 'that item is not on its line any more: the page changed, so it is drawn again' };
  lines[line] = found.replace(TASK_LINE, `$1${checked ? 'x' : ' '}$3`);
  return lines.join('\n');
}

// What a fresh install shows, written nowhere: no page is forced on anyone.
export const WELCOME_PAGE = `# General

No page yet. A page is a Markdoc file in \`~/.dashboard/pages\`, one tab each, and
\`general.md\` is the first. The manager's agent builds them: ask it for a page of
a milestone's progress, your usage and the workers, a plan with steps to tick, or
a chart.

{% button ask="Build me a General page in ~/.dashboard/pages/general.md: the open milestones' progress, this week's usage, the workers and the open pull requests." %}Ask the agent to build it{% /button %}
`;
