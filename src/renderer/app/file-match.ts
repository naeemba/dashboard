import { fuzzyPlaces, spanOf } from '../../shared/app/fuzzy';

// A project file found by what is typed, the way an editor's quick-open finds one: fuzzy.ts's match,
// on the file's path in the project. A match inside the file's own name beats one that needs the
// folder, so `page` finds page.ts before app/pager-setup.ts; then the tighter span, then the shorter
// path. The marks are the matched letters' places in the name and in the folder, for the box to draw.
export type FileMatch<Item> = { item: Item; name: string; folder: string; nameMarks: number[]; folderMarks: number[] };

// ponytail: quick open's box and the Explorer's filter draw every row they are given on each
// keystroke, so each shows at most this many; enough to scroll, and a long list means the query needs
// another letter, not more rows.
export const FILE_ROW_LIMIT = 100;

type Scored<Item> = { item: Item; path: string; slash: number; places: number[]; inName: boolean };

function scored<Item>(item: Item, path: string, query: string): Scored<Item> | null {
  const slash = path.lastIndexOf('/');
  const inName = fuzzyPlaces(path.slice(slash + 1), query);
  const places = inName?.map((place) => place + slash + 1) ?? fuzzyPlaces(path, query);
  return places && { item, path, slash, places, inName: inName !== null };
}

// The marks are built for the rows kept, not for every file that matched.
function shown<Item>({ item, path, slash, places }: Scored<Item>): FileMatch<Item> {
  return {
    item,
    name: path.slice(slash + 1),
    folder: slash === -1 ? '' : path.slice(0, slash),
    nameMarks: places.filter((place) => place > slash).map((place) => place - slash - 1),
    folderMarks: places.filter((place) => place < slash),
  };
}

// The best `limit` of `items` for the query, best first; with nothing typed, the first `limit` as given.
export function rankFiles<Item>(items: readonly Item[], pathOf: (item: Item) => string, query: string, limit: number): FileMatch<Item>[] {
  if (query.trim() === '') return items.slice(0, limit).map((item) => shown({ item, path: pathOf(item), slash: pathOf(item).lastIndexOf('/'), places: [], inName: true }));
  return items.map((item) => scored(item, pathOf(item), query)).filter((match): match is Scored<Item> => match !== null)
    .sort((one, other) => Number(other.inName) - Number(one.inName) || spanOf(one.places) - spanOf(other.places) || one.path.length - other.path.length)
    .slice(0, limit)
    .map(shown);
}
