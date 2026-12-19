import { rankFiles } from './file-match';
import type { SearchRow } from '../../shared/app/fuzzy';
import { searchOverlay } from './overlay';
import type { FileEntry } from '../../shared/drawer/drawer';

// One kind of thing the quick-open box finds: the rows it has for what is typed, each row's choice
// the way to open it. Files are the one source now; a palette of commands or cards is another source
// in the list the box is given, not another dialog.
export type QuickOpenSource = (query: string) => SearchRow<() => void>[];

// ponytail: the box draws every row it is given on each keystroke, so a source answers at most this
// many; enough to scroll, and a long list means the query needs another letter, not more rows.
const ROW_LIMIT = 100;

// A project's files by name: the name leads, its folder dim after it, the matched letters marked. A
// file is matched by its name in the project, the Explorer's row name.
export function fileSource(files: readonly FileEntry[], open: (file: FileEntry) => void): QuickOpenSource {
  const byName = new Map(files.filter((file) => !file.folder).map((file) => [file.name, file]));
  return (query) => rankFiles([...byName.keys()], query, ROW_LIMIT).map((match) => ({
    name: match.name,
    detail: match.folder,
    choice: () => open(byName.get(match.path) as FileEntry),
    marks: { name: match.nameMarks, detail: match.folderMarks },
  }));
}

// The box over the page: arrows walk the rows, Enter answers the highlighted row's way to open it, and
// Escape answers undefined, so the caller gives the keyboard back to where it was.
export function quickOpen(sources: readonly QuickOpenSource[]): Promise<(() => void) | undefined> {
  return searchOverlay({
    name: 'quick-open',
    placeholder: 'Find a file by name',
    rows: (query) => sources.flatMap((source) => source(query)),
    empty: 'No file matches.',
    glyph: () => 'editor',
  });
}
