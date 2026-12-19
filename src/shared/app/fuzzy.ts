// Subsequence matching, the rule every fuzzy finder uses: the query matches when its letters appear in
// order, not necessarily together, case and spaces aside. The score is the span the match covers, so
// the tightest match wins.
export function fuzzyScore(text: string, query: string): number | null {
  const places = fuzzyPlaces(text, query);
  if (places === null) return null;
  return places.length === 0 ? 0 : places[places.length - 1] - places[0];
}

// Where the query's letters fall in the text, or null when they do not all appear in order. Forward
// first, taking each letter as early as it comes, which finds where the shortest match can end; then
// back from that end, taking each letter as late as it comes, which pulls the start in, so `ts` on
// `tests/setup.ts` lands on the `.ts` rather than the `t` of `tests` and the `s` of `setup`.
export function fuzzyPlaces(text: string, query: string): number[] | null {
  const haystack = text.toLowerCase();
  const letters = query.toLowerCase().replace(/\s+/g, '');
  const places: number[] = [];
  let index = -1;
  for (const character of letters) {
    index = haystack.indexOf(character, index + 1);
    if (index === -1) return null;
    places.push(index);
  }
  for (let letter = letters.length - 2; letter >= 0; letter -= 1) {
    places[letter] = haystack.lastIndexOf(letters[letter], places[letter + 1] - 1);
  }
  return places;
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
  // The letters the query matched, by place in the name and in the detail, drawn marked.
  marks?: { name: number[]; detail: number[] };
};

// A list ranked by what is typed, the one a setting is on now marked, as /effort's and the foot's sheets show it.
export function markedRows<Choice>(choices: Choice[], current: Choice | undefined, label: (choice: Choice) => string, query: string, detail: (choice: Choice) => string = () => ''): SearchRow<Choice>[] {
  return ranked(choices, label, query).map((choice) => ({ name: `${choice === current ? '● ' : ''}${label(choice)}`, detail: detail(choice), choice }));
}

// The text cut where it turns from marked to not, so a run of matched letters is drawn as one mark.
export function markedRuns(text: string, places: readonly number[]): { text: string; marked: boolean }[] {
  const marked = new Set(places);
  const runs: { text: string; marked: boolean }[] = [];
  for (let index = 0; index < text.length; index += 1) {
    const last = runs[runs.length - 1];
    const isMarked = marked.has(index);
    if (last?.marked === isMarked) last.text += text[index];
    else runs.push({ text: text[index], marked: isMarked });
  }
  return runs;
}
