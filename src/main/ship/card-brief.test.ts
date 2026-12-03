import { describe, expect, it } from 'vitest';
import { addCard, emptyBoard, setBranch, setNotes, type Board } from '../../shared/board/board';
import { cardBrief, FILES_NAMED, inFlightBranches } from './card-brief';

const base = { remote: 'origin', branch: 'main' };
const DOING = 3;
const REVIEW = 4;

// The shipped card in Todo with a subtask, and beside it: one in Doing and one in Review with a
// branch, one in Doing with none, and one in Done with a branch.
function board(): Board {
  let next = addCard(emptyBoard(), { column: 1, card: 0 }, 'card', 'the card').board;
  next = setNotes(next, { column: 1, card: 0 }, 'what to build').board;
  next = addCard(next, { column: 0, card: 0 }, 'child', 'the subtask').board;
  next = { ...next, columns: next.columns.map((column, at) => (at === 0 ? { ...column, cards: column.cards.map((card) => ({ ...card, parent: 'card' })) } : column)) };
  const placed: [number, string, string | undefined][] = [[DOING, 'doing', 'doing-work'], [DOING, 'bare', undefined], [REVIEW, 'review', 'review-work'], [5, 'done', 'done-work']];
  for (const [column, id, branch] of placed) {
    const card = next.columns[column].cards.length;
    next = addCard(next, { column, card }, id, `the ${id} card`).board;
    next = setBranch(next, { column, card }, branch).board;
  }
  return next;
}

describe('inFlightBranches', () => {
  it('takes the cards in Doing and Review with a branch, never the shipped one', () => {
    const shipped = setBranch(board(), { column: DOING, card: 0 }, 'doing-work').board;
    expect(inFlightBranches(shipped, 'doing').map(({ card }) => card.id)).toEqual(['review']);
    expect(inFlightBranches(board(), 'card').map(({ column, branch }) => [column, branch])).toEqual([['Doing', 'doing-work'], ['Review', 'review-work']]);
  });
});

describe('cardBrief', () => {
  it('prints the card and its subtasks as `board show` does, then each in-flight branch\'s files', () => {
    const files = Array.from({ length: FILES_NAMED + 2 }, (_, at) => `src/${at}.ts`);
    const inFlight = inFlightBranches(board(), 'card');
    const brief = cardBrief(board(), 'card', base, inFlight, new Map([['doing', files], ['review', []]]));
    expect(brief).toBe([
      'The card, as `board show` printed it at dispatch:',
      '',
      'Todo  medium  card  the card',
      '',
      'what to build',
      '',
      'Subtasks',
      '  Backlog  child  the subtask',
      '',
      'Subtask:',
      '',
      'Backlog  medium  child  the subtask',
      '',
      'In flight beside it, with the files each branch changes off origin/main:',
      '',
      'Doing  doing  the doing card  (doing-work)',
      ...files.slice(0, FILES_NAMED).map((file) => `  ${file}`),
      '  and 2 more',
      '',
      'Review  review  the review card  (review-work)',
      '  (no commits off origin/main yet)',
    ].join('\n'));
  });

  it('says when nothing else is in flight, and gives no brief for a card gone from the board', () => {
    expect(cardBrief(board(), 'card', base, [], new Map())).toMatch(/\nIn flight beside it: no other card in Doing or Review has a branch\.$/);
    expect(cardBrief(board(), 'missing', base, [], new Map())).toBe('');
  });
});
