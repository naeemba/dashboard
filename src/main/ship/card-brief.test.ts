import { describe, expect, it } from 'vitest';
import { addCard, addComment, setBranch, setNotes, setPullRequest, unlistedColumn, type Board } from '../../shared/board/board';
import { formerBoard } from '../../shared/board/test-board';
import { BRIEF_LIMIT, cardBrief, FILES_NAMED, inFlightBranches } from './card-brief';

const base = { remote: 'origin', branch: 'main' };
const DOING = 3;
const REVIEW = 4;
const DONE = 5;

// The shipped card in Todo with a subtask, and beside it: one in Doing and one in Review with a
// branch, one in Doing with none, and one in Done with a branch.
function board(): Board {
  let next = addCard(formerBoard(), { column: 1, card: 0 }, 'card', 'the card').board;
  next = setNotes(next, { column: 1, card: 0 }, 'what to build').board;
  next = addCard(next, { column: 0, card: 0 }, 'child', 'the subtask').board;
  next = { ...next, columns: next.columns.map((column, at) => (at === 0 ? { ...column, cards: column.cards.map((card) => ({ ...card, parent: 'card' })) } : column)) };
  const placed: [number, string, string | undefined][] = [[DOING, 'doing', 'doing-work'], [DOING, 'bare', undefined], [REVIEW, 'review', 'review-work'], [DONE, 'done', 'done-work']];
  for (const [column, id, branch] of placed) {
    const card = next.columns[column].cards.length;
    next = addCard(next, { column, card }, id, `the ${id} card`).board;
    next = setBranch(next, { column, card }, branch).board;
  }
  return next;
}

describe('inFlightBranches', () => {
  it('takes the cards with a branch whose work is not over, whatever their column\'s name, never the shipped one', () => {
    expect(inFlightBranches(board(), 'doing').map(({ card }) => card.id)).toEqual(['review']);
    expect(inFlightBranches(board(), 'card').map(({ column, branch }) => [column, branch])).toEqual([['Doing', 'doing-work'], ['Review', 'review-work']]);
    const renamed = { columns: board().columns.map((column) => (column.name === 'Doing' ? { ...column, name: 'Building' } : column)) };
    expect(inFlightBranches(renamed, 'card').map(({ column }) => column)).toEqual(['Building', 'Review']);
  });

  it('leaves out the cards of an unlisted column', () => {
    const takenOff = { columns: board().columns.map((column) => (column.name === 'Doing' ? unlistedColumn('Doing', column.cards) : column)) };
    expect(inFlightBranches(takenOff, 'card').map(({ column }) => column)).toEqual(['Review']);
  });

  it('lists a started card still in Todo', () => {
    const started = addCard(board(), { column: 1, card: 1 }, 'started', 'the started card').board;
    const withBranch = setBranch(started, { column: 1, card: 1 }, 'started-work').board;
    expect(inFlightBranches(withBranch, 'card').map(({ column, branch }) => [column, branch])).toContainEqual(['Todo', 'started-work']);
  });

  it('leaves out a merged card still in Review', () => {
    const review = { column: REVIEW, card: 0 };
    const merged = addComment(setPullRequest(board(), review, 530).board, review, 'Pull request #530 merged').board;
    expect(inFlightBranches(merged, 'card').map(({ card }) => card.id)).toEqual(['doing']);
  });
});

describe('cardBrief', () => {
  it('prints the card and its subtasks as `board show` does, then each in-flight branch\'s files', () => {
    const files = Array.from({ length: FILES_NAMED + 2 }, (_, at) => `src/${at}.ts`);
    const [doing, review] = inFlightBranches(board(), 'card');
    const brief = cardBrief(board(), 'card', base, [{ ...doing, files }, { ...review, files: [] }]);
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
      'Doing  medium  doing  the doing card  (doing-work)',
      ...files.slice(0, FILES_NAMED).map((file) => `  ${file}`),
      '  and 2 more',
      '',
      'Review  medium  review  the review card  (review-work)',
      '  (no commits off origin/main yet)',
    ].join('\n'));
  });

  it('says when nothing else is in flight, and gives no brief for a card gone from the board', () => {
    expect(cardBrief(board(), 'card', base, [])).toMatch(/\nIn flight beside it: no other card being worked has a branch\.$/);
    expect(cardBrief(board(), 'missing', base, [])).toBe('');
  });

  it('sends the agent to the pull request of a branch not fetched here', () => {
    const withPullRequest = setPullRequest(board(), { column: REVIEW, card: 0 }, 530).board;
    const [doing, review] = inFlightBranches(withPullRequest, 'card');
    const brief = cardBrief(withPullRequest, 'card', base, [{ ...doing, files: null }, { ...review, files: null }]);
    expect(brief).toContain('(doing-work)\n  (its branch is not fetched here)');
    expect(brief).toContain('(review-work · #530)\n  (not fetched here; read #530\'s files)');
  });

  // On Windows the prompt rides the command line, which refuses one past 32,767 characters.
  it('cuts a brief past the limit at a whole line and names the commands that print the rest', () => {
    const long = setNotes(board(), { column: 1, card: 0 }, Array.from({ length: 2000 }, (_, at) => `line ${at}`).join('\n')).board;
    const brief = cardBrief(long, 'card', base, []);
    expect(brief.length).toBeLessThanOrEqual(BRIEF_LIMIT);
    expect(brief).toMatch(/\nline \d+\n\n\(cut at 12000 characters: `board show card`, then `board show` each card under Subtasks, and `board list` print the rest\)$/);
  });
});
