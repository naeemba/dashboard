// A project file found by what is typed, the way an editor's quick-open finds one: the query's letters
// in order, spaces ignored. A match inside the file's own name beats one that needs the folder, so
// `page` finds page.ts before app/pager-setup.ts; then the tighter span, then the shorter path. The
// marks are the matched letters' places in the name and in the folder, for the box to draw.
export type FileMatch = { path: string; name: string; folder: string; nameMarks: number[]; folderMarks: number[] };

type Scored = FileMatch & { inName: boolean; span: number };

// Where the query's letters fall in the text, or null when they do not all appear in order. Forward
// first, taking each letter as early as it comes, which finds where the shortest match can end; then
// back from that end, taking each letter as late as it comes, which pulls the start in, so `ts` on
// `tests/setup.ts` marks the `.ts` rather than the `t` of `tests` and the `s` of `setup`.
function matchedPlaces(text: string, query: string): number[] | null {
  const haystack = text.toLowerCase();
  const places: number[] = [];
  let index = -1;
  for (const character of query) {
    index = haystack.indexOf(character, index + 1);
    if (index === -1) return null;
    places.push(index);
  }
  for (let letter = query.length - 2; letter >= 0; letter -= 1) {
    places[letter] = haystack.lastIndexOf(query[letter], places[letter + 1] - 1);
  }
  return places;
}

function scored(path: string, query: string): Scored | null {
  const slash = path.lastIndexOf('/');
  const name = path.slice(slash + 1);
  const folder = slash === -1 ? '' : path.slice(0, slash);
  const inName = matchedPlaces(name, query);
  const places = inName ?? matchedPlaces(path, query)?.map((place) => place - slash - 1);
  if (!places) return null;
  return {
    path, name, folder,
    nameMarks: places.filter((place) => place >= 0),
    folderMarks: places.filter((place) => place < 0).map((place) => place + slash + 1),
    inName: inName !== null,
    span: places[places.length - 1] - places[0],
  };
}

// The best `limit` of `paths` for the query, best first. With nothing typed, the first `limit` as given.
export function rankFiles(paths: readonly string[], typed: string, limit: number): FileMatch[] {
  const query = typed.toLowerCase().replace(/\s+/g, '');
  const matches = query === ''
    ? paths.slice(0, limit).map((path) => scored(path, '') as Scored)
    : paths.map((path) => scored(path, query)).filter((match): match is Scored => match !== null)
      .sort((one, other) => Number(other.inName) - Number(one.inName) || one.span - other.span || one.path.length - other.path.length)
      .slice(0, limit);
  return matches.map(({ path, name, folder, nameMarks, folderMarks }) => ({ path, name, folder, nameMarks, folderMarks }));
}
