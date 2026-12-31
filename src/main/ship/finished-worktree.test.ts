import { describe, expect, it } from 'vitest';
import { BACKLOG_COLUMN, CANCELLED_COLUMN, columnNamed, moveCardById, type Board, newColumn, REVIEW_COLUMN, unlistedColumn } from '../../shared/board/board';
import { boardWith } from '../../shared/board/test-board';
import { columnUnclear, followedPullRequest, needsWorktree, worktreeKept } from './finished-worktree';

const CARD = '7bd176c4-65d3-45b6-8237-58625797ea93';

const boardWithCard = (): Board => boardWith(BACKLOG_COLUMN, CARD);

describe('needsWorktree', () => {
  it('is true for a card still waiting to be worked', () => {
    expect(needsWorktree(boardWithCard(), CARD)).toBe(true);
  });

  it('is true for a card sitting in Review', () => {
    expect(needsWorktree(moveCardById(boardWithCard(), CARD, 4) as Board, CARD)).toBe(true);
  });

  it('is false for a card in Done', () => {
    expect(needsWorktree(moveCardById(boardWithCard(), CARD, 5) as Board, CARD)).toBe(false);
  });

  // A board that had Cancelled before Review: position alone would say the cancelled card still needs its worktree.
  it.each(['finished', 'cancelled'])('is false for a card in a %s column, whatever its name and wherever it sits', (type) => {
    const board = boardWithCard();
    const reordered = { columns: [board.columns[0], newColumn('Over', [], { type }), ...board.columns.slice(1)] };
    expect(needsWorktree(moveCardById(reordered, CARD, 1) as Board, CARD)).toBe(false);
  });

  // Deleted, or lost with a file that would not parse: neither says the work is over.
  it('is null for a card this board does not mention', () => {
    expect(needsWorktree(boardWithCard(), 'no-longer-on-the-board')).toBeNull();
  });

  // No Review column is no column to be past.
  it('is true on a board with no Review column', () => {
    const board = { columns: [newColumn('Doing', [{ id: CARD, title: 'a', notes: '', priority: 'medium' as const, parent: null }])] };
    expect(needsWorktree(board, CARD)).toBe(true);
  });
});

// It stands last, past Review, whatever the column was: read as past Review, the card's worktree would go.
describe('a card in an unlisted column', () => {
  it('still needs its worktree, and its column is unclear', () => {
    const { columns } = boardWithCard();
    const board = { columns: [...columns.slice(1), unlistedColumn('Building', columns[0].cards)] };
    expect([needsWorktree(board, CARD), columnUnclear(board, CARD)]).toEqual([true, true]);
  });

  // Else a typo in Review's `pass` would keep the worktree of every finished card on disk.
  it('is told apart from a pass to a column the board does not have', () => {
    const board = boardWithCard();
    const columns = board.columns.map((column) => (column.name === REVIEW_COLUMN ? { ...column, instruction: '/review', pass: 'Shiped' } : column));
    expect(columnUnclear({ columns }, CARD)).toBe(false);
  });

  // Else the worktrees of cards that may not have merged would go while the file is broken.
  it('has an unclear column too while another column\'s pull request setting cannot be read', () => {
    const { columns } = boardWithCard();
    expect(columnUnclear({ columns: [...columns, newColumn('Released', [], { type: 'finished', pullRequestMerged: 'yes' })] }, CARD)).toBe(true);
  });
});

describe('followedPullRequest', () => {
  function withNumber(column: number): Board {
    const board = moveCardById(boardWithCard(), CARD, column) as Board;
    return { columns: board.columns.map((each) => ({ ...each, cards: each.cards.map((card) => ({ ...card, pullRequest: 12 })) })) };
  }

  // Done: card.follow moves a card there only after the merge, so the number is the one that merged.
  it('is the number card.follow put on a card in Review or Done', () => {
    expect(followedPullRequest(withNumber(4), CARD)).toBe(12);
    expect(followedPullRequest(withNumber(5), CARD)).toBe(12);
  });

  it('is that number in a finished column in front of Review too', () => {
    const [, todo, ...rest] = withNumber(1).columns;
    expect(followedPullRequest({ columns: [newColumn('Shipped', todo.cards, { type: 'finished' }), ...rest] }, CARD)).toBe(12);
  });

  // Doing: its pull request closed unmerged, or a fresh ship of it has opened nothing yet.
  it('is null before Review, in Cancelled, and without a number', () => {
    expect(followedPullRequest(withNumber(3), CARD)).toBeNull();
    expect(followedPullRequest(withNumber(columnNamed(boardWithCard(), CANCELLED_COLUMN)), CARD)).toBeNull();
    expect(followedPullRequest(moveCardById(boardWithCard(), CARD, 4) as Board, CARD)).toBeNull();
    expect(followedPullRequest(withNumber(4), 'not-on-the-board')).toBeNull();
  });

  it('is null in an unlisted column on a board with Review', () => {
    const [backlog, todo, ...rest] = withNumber(1).columns;
    expect(followedPullRequest({ columns: [backlog, ...rest, unlistedColumn('Building', todo.cards)] }, CARD)).toBeNull();
  });

  it('is that number on a board with no Review column only once the card is finished', () => {
    const card = { id: CARD, title: 'a', notes: '', priority: 'medium' as const, parent: null, pullRequest: 12 };
    expect(followedPullRequest({ columns: [newColumn('Shipped', [card], { type: 'finished' })] }, CARD)).toBe(12);
    expect(followedPullRequest({ columns: [newColumn('Building', [card])] }, CARD)).toBeNull();
  });
});

describe('worktreeKept', () => {
  it('appends a line saying why the worktree is still there', () => {
    const said = worktreeKept(boardWithCard(), CARD, '2 uncommitted files in ship-it');
    expect(said?.columns[0].cards[0].comments?.map((comment) => comment.body))
      .toEqual(['Worktree kept: 2 uncommitted files in ship-it']);
  });

  it('is null for a card that is not on this board', () => {
    expect(worktreeKept(boardWithCard(), 'someone-else', 'whatever')).toBeNull();
  });

  // The trail is append-only and the sweep tries each card once per run of the app, so a worktree that
  // stays dirty would otherwise leave the card another copy of the same line every restart.
  it('says nothing twice in a row', () => {
    const said = worktreeKept(boardWithCard(), CARD, 'locked');
    expect(worktreeKept(said as Board, CARD, 'locked')).toBeNull();
  });

  it('says a different reason even when one is already there', () => {
    const said = worktreeKept(boardWithCard(), CARD, 'locked');
    const again = worktreeKept(said as Board, CARD, '1 uncommitted file in ship-it');
    expect(again?.columns[0].cards[0].comments).toHaveLength(2);
  });
});
