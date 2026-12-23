import path from 'node:path';
import { wholePath } from '../app/whole-path';
import { checkPage, parsePage } from '../../shared/pages/page-schema';

export const PAGE_USAGE = `page — the manager's pages, Markdoc files in ~/.dashboard/pages

  page check <file>

check prints each of Markdoc's errors as <file>:<line>: <message> and exits 1, or prints
"<file>: ok" and exits 0. A bare name such as general.md is looked for in ~/.dashboard/pages.
The tags a page may use are the dashboard-pages skill's. Needs no app.`;

export type PageAnswer = { code: number; out: string; error: string };

// `read` answers the file's text, null when it is not there. `~/` is read here, as the page_check tool
// goes through no shell.
export function runPageCommand(
  words: readonly string[], pagesFolder: string, home: string, read: (file: string) => string | null,
): PageAnswer {
  const [verb, file, ...rest] = words;
  if (verb !== 'check' || file === undefined || rest.length > 0) return { code: 2, out: '', error: PAGE_USAGE };
  const where = wholePath(file, home) ?? (file.includes('/') ? file : path.join(pagesFolder, file));
  const text = read(where);
  if (text === null) return { code: 2, out: '', error: `${where} is not there` };
  const errors = checkPage(parsePage(text));
  if (errors.length === 0) return { code: 0, out: `${where}: ok`, error: '' };
  return { code: 1, out: errors.map((found) => `${where}:${found.line}: ${found.message}`).join('\n'), error: '' };
}
