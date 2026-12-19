import { rankFiles } from './file-match';
import type { SearchRow } from '../../shared/app/fuzzy';
import { searchOverlay } from './overlay';
import { FILE_LIST_EMPTY, type FileEntry } from '../../shared/drawer/drawer';
import { failureText } from '../../shared/errors/failure';

// ponytail: the box draws every row it is given on each keystroke, so it shows at most this many;
// enough to scroll, and a long list means the query needs another letter, not more rows.
const ROW_LIMIT = 100;

// A project's files by name: the name leads, its folder dim after it, the matched letters marked. A
// file is matched by its name in the project, the Explorer's row name.
export function fileRows(files: readonly FileEntry[], open: (file: FileEntry) => void): (query: string) => SearchRow<() => void>[] {
  const listed = files.filter((file) => !file.folder);
  return (query) => rankFiles(listed, (file) => file.name, query, ROW_LIMIT).map((match) => ({
    name: match.name,
    detail: match.folder,
    choice: () => open(match.item),
    marks: { name: match.nameMarks, detail: match.folderMarks },
  }));
}

// What the list says with no row in it: the files still coming, none at all, or none for the query.
export function emptyLine(files: readonly FileEntry[] | undefined): string {
  if (files === undefined) return 'Listing the files…';
  return files.some((file) => !file.folder) ? FILE_LIST_EMPTY.unmatched : FILE_LIST_EMPTY.empty;
}

// The box over the page, open from the keypress on so what is typed lands in it rather than in the
// pane, and filled when the list arrives: arrows walk the rows, Enter answers the highlighted row's way
// to open it, and Escape answers undefined, so the caller gives the keyboard back to where it was.
export function quickOpen(listing: Promise<readonly FileEntry[]>, open: (file: FileEntry) => void): Promise<(() => void) | undefined> {
  let rows: (query: string) => SearchRow<() => void>[] = () => [];
  let empty = emptyLine(undefined);
  return searchOverlay({
    name: 'quick-open',
    placeholder: 'Find a file by name',
    rows: (query) => rows(query),
    empty: () => empty,
    glyph: () => 'editor',
    watch: (changed) => {
      let closed = false;
      listing.then(
        (files) => { rows = fileRows(files, open); empty = emptyLine(files); },
        (error: unknown) => { empty = `Could not list the files: ${failureText(error)}`; },
      ).then(() => { if (!closed) changed(); });
      return () => { closed = true; };
    },
  });
}
