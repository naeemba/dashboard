import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { sourceFiles } from '../testing/source-files';

// An action that takes a card id names its fields in `cardIds`, so bind makes a short one whole
// before the action reads it (wholeCardIds). pane.start took `cardId` without it, and `pane start
// --card 6392d997` was told the card was not on the board while `board show 6392d997` found it.
// A file defining an action that reads a card id, by cardInput or a field named cardId, declares
// cardIds, unless it is one of these, whose card id only the app's own code hands over, already whole.
const WHOLE_ALREADY: Record<string, string> = {
  'src/main/actions/pane/dispatch.ts': 'the card a ship, a review or pane run started a pane for',
  'src/main/actions/pane/open.ts': 'a pane opened by hand, which has no card',
  'src/main/actions/pane/restore.ts': 'a pane brought back after a restart, which has no card',
  'src/main/actions/worktree/make.ts': 'the card a ship makes a worktree for',
};

const withoutComments = (text: string): string => text.replace(/^\s*\/\/.*$/gm, '');

function takingCardIds(): { file: string; declares: boolean }[] {
  return sourceFiles('src/main/actions')
    .map((file) => ({ file, code: withoutComments(readFileSync(file, 'utf8')) }))
    .filter(({ code }) => code.includes('= action<') && /cardInput\(|\bcardId\b/.test(code))
    .map(({ file, code }) => ({ file, declares: code.includes('cardIds:') }));
}

describe('card ids at every action', () => {
  it('has every action that takes a card id name it in cardIds', () => {
    const missing = takingCardIds().filter(({ file, declares }) => !declares && WHOLE_ALREADY[file] === undefined);
    expect(missing).toEqual([]);
  });

  it('exempts only files that still define such an action', () => {
    const taking = new Set(takingCardIds().filter(({ declares }) => !declares).map(({ file }) => file));
    expect(Object.keys(WHOLE_ALREADY).filter((file) => !taking.has(file))).toEqual([]);
  });
});

// The doors that are no action's. A card id typed as a flag is parsed only in session-cli.ts:
// `pane start --card` and `--after`, which reach pane.start's cardIds, and `pane run --card` and
// `pane landed --card`, which session-requests.ts makes whole with wholeCardId (a test for each is in
// session-requests-pool.test.ts). A new card flag, or one parsed anywhere else, raises a count here:
// it names its field in an action's cardIds or calls wholeCardId, with a test, and the count moves.
// An action's own flags (card.ship's --after) are bind's, above, and the board command's own verbs
// take a prefix through findCard (board-cli.test.ts).
const CARD_FLAG_DOORS: { call: string; allowed: Record<string, number> }[] = [
  { call: "'--card'", allowed: { 'src/main/workers/session-cli.ts': 2 } },
  { call: "'--after'", allowed: { 'src/main/workers/session-cli.ts': 1 } },
  { call: 'wholeCardId(', allowed: { 'src/main/actions/action.ts': 1, 'src/main/workers/session-requests.ts': 2 } },
];

function callsOf(call: string): Record<string, number> {
  const found: Record<string, number> = {};
  for (const file of sourceFiles('src/main')) {
    const count = withoutComments(readFileSync(file, 'utf8')).split(call).length - 1;
    if (count > 0) found[file] = count;
  }
  return found;
}

describe('card ids at the doors that are no action\'s', () => {
  it.each(CARD_FLAG_DOORS)('$call is made only where it is today', ({ call, allowed }) => {
    expect(callsOf(call)).toEqual(allowed);
  });
});
