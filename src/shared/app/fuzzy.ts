// Subsequence matching, the rule every fuzzy finder uses: the query matches when its letters appear in
// order, not necessarily together, case and spaces aside. The score is the span the match covers, so
// the tightest match wins.
export function fuzzyScore(text: string, query: string): number | null {
  const places = fuzzyPlaces(text, query);
  return places === null ? null : spanOf(places);
}

// Whether every word of the query is somewhere in the text, inside a longer word too, in any order, case
// aside: for a long list of sentences, where letters merely in order would match nearly every row. An
// empty query matches.
export function hasEveryWord(text: string, query: string): boolean {
  const haystack = text.toLowerCase();
  return query.toLowerCase().split(/\s+/).every((word) => haystack.includes(word));
}

// The width a match covers, first matched letter to last; 0 for the empty query's match.
export const spanOf = (places: readonly number[]): number => (places.length === 0 ? 0 : places[places.length - 1] - places[0]);

// Where the query's letters fall in the text, or null when they do not all appear in order. Each place
// the first letter occurs is tried as a start, taking every later letter as early as it comes, and the
// narrowest window wins, the latest on a tie: so `ts` on `tests/setup.ts` lands on the `.ts`, and `md`
// on `make-docs.md` on the `.md` rather than the `m` of `make` and the `d` of `docs`. The query is
// split by code point, so an emoji is one letter at the place its first half starts.
export function fuzzyPlaces(text: string, query: string): number[] | null {
  const haystack = text.toLowerCase();
  const letters = [...query.toLowerCase().replace(/\s+/g, '')];
  if (letters.length === 0) return [];
  let best: number[] | null = null;
  for (let start = haystack.indexOf(letters[0]); start !== -1; start = haystack.indexOf(letters[0], start + 1)) {
    const places = [start];
    let after = start + letters[0].length;
    for (const letter of letters.slice(1)) {
      const index = haystack.indexOf(letter, after);
      // A later start finds each letter no earlier, so it cannot match either.
      if (index === -1) return best;
      places.push(index);
      after = index + letter.length;
    }
    if (best === null || spanOf(places) <= spanOf(best)) best = places;
  }
  return best;
}

// The items whose text matches the query, best first; all of them in their own order for an empty
// query, since every one scores 0 and the sort is stable. That case returns early: a picker calls
// this on every keystroke, and /rewind's prompts can be long pasted text not worth lowercasing.
// `tieBreak` orders items the score cannot separate, the empty query included; without it they keep
// their own order.
export function ranked<T>(items: T[], textOf: (item: T) => string, query: string, tieBreak?: (one: T, other: T) => number): T[] {
  if (query.trim() === '') return tieBreak ? [...items].sort(tieBreak) : [...items];
  return items
    .map((item) => ({ item, score: fuzzyScore(textOf(item), query) }))
    .filter((each): each is { item: T; score: number } => each.score !== null)
    .sort((one, other) => one.score - other.score || (tieBreak?.(one.item, other.item) ?? 0))
    .map(({ item }) => item);
}

// One row of a search list: what it is called, what else is worth saying about it, and what choosing
// it answers with. The choice is the caller's own type — a project's path in the picker, a card's id
// in the board's search — so nothing about what a row means leaks into overlay.ts's dialog that draws
// it. Here rather than beside that dialog because shared code builds rows too (chat-commands.ts,
// chat-history.ts, chat-mcp.ts, chat-rewind.ts), and ranks them with the functions above.
export type SearchRow<Choice> = {
  name: string;
  detail: string;
  choice: Choice;
  // The row's own class, on top of the list's. Only a row that is not one of the things being
  // searched needs one — the picker's line that opens a folder dialog.
  className?: string;
  // The name of the group the row is in, drawn over the first row of each. The caller keeps the rows of one
  // group together.
  group?: string;
  // The letters the query matched, by place in the name and in the detail, drawn marked.
  marks?: { name: number[]; detail: number[] };
  // Short words drawn as chips between the name and the detail, each with its own class if any.
  tags?: readonly { text: string; className?: string }[];
  // What the preview beside the list shows while this row is highlighted, in a dialog that has one.
  preview?: string;
};

// A list ranked by what is typed, the one a setting is on now marked, as /effort's and the foot's sheets show it.
export function markedRows<Choice>(choices: Choice[], current: Choice | undefined, label: (choice: Choice) => string, query: string, detail: (choice: Choice) => string = () => ''): SearchRow<Choice>[] {
  return ranked(choices, label, query).map((choice) => ({ name: `${choice === current ? '● ' : ''}${label(choice)}`, detail: detail(choice), choice }));
}

// The text cut where it turns from marked to not, so a run of matched letters is drawn as one mark.
// Walked by code point, so a marked emoji keeps both its halves in the one mark.
export function markedRuns(text: string, places: readonly number[]): { text: string; marked: boolean }[] {
  const marked = new Set(places);
  const runs: { text: string; marked: boolean }[] = [];
  let index = 0;
  for (const character of text) {
    const last = runs[runs.length - 1];
    const isMarked = marked.has(index);
    if (last?.marked === isMarked) last.text += character;
    else runs.push({ text: character, marked: isMarked });
    index += character.length;
  }
  return runs;
}
