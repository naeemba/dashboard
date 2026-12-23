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

// A GFM task item's line: any quote marks and outer bullets, the item's own bullet, then its mark.
const TASK_LINE = /^((?:[\s>]|(?:[-*+]|\d+[.)])\s)*(?:[-*+]|\d+[.)])\s+\[)([ xX])(\](?:\s|$))/;

// Read off the source for the drawing too (page-schema.ts): the parser has already taken the
// backslash off a `- \[ ]`, which is no task.
export const isTaskLine = (line: string): boolean => TASK_LINE.test(line);

// The page with the task item on `line` (zero-based) ticked or unticked. Refused when that line is no
// longer `drawn`, the line the screen drew: another item may have taken its place.
export function tickLine(text: string, line: number, drawn: string, checked: boolean): string | Refused {
  const lines = text.split('\n');
  const found = lines[line];
  if (found !== drawn || !isTaskLine(found)) return { refused: 'that item is not on its line any more: the page changed, so it is drawn again' };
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
