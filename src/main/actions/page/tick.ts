import type { Refused } from '../../../shared/app/bridge';
import { isPageFile, tickLine } from '../../../shared/pages/page-files';
import { action } from '../action';

// A task item on a manager page ticked or unticked: that line's `[ ]` or `[x]` rewritten in its file,
// from the pages screen. The watcher draws the page again from the file.

type PageTickPorts = {
  read(file: string): string | null;
  write(file: string, text: string): void;
};

type PageTickInput = { file: string; line: number; checked: boolean };

export const pageTick = action<PageTickPorts, PageTickInput, { output: string }>('page.tick', {
  words: [],
  input({ file, line, checked }): PageTickInput | Refused {
    if (typeof file !== 'string' || !isPageFile(file)) return { refused: 'no page file was named' };
    if (typeof line !== 'number' || !Number.isInteger(line) || line < 0) return { refused: 'no line of the page was named' };
    return { file, line, checked: checked === true };
  },
  async run(ports, { file, line, checked }) {
    const text = ports.read(file);
    if (text === null) return { refused: `${file} is not in the pages folder any more` };
    const ticked = tickLine(text, line, checked);
    if (typeof ticked !== 'string') return ticked;
    ports.write(file, ticked);
    return { output: `${checked ? 'ticked' : 'unticked'} line ${line + 1} of ${file}` };
  },
});
