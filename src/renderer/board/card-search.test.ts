import { describe, expect, it } from 'vitest';
import { cardRows, RECENT_FINISHED } from './card-search';
import { DEFAULT_PRIORITY, type Board, type Card, newColumn } from '../../shared/board/board';

const card = (title: string, fields: Partial<Card> = {}): Card => ({
  id: title,
  title,
  notes: '',
  priority: DEFAULT_PRIORITY,
  parent: null,
  ...fields,
});

const board = (columns: Record<string, Card[]>): Board => ({
  columns: Object.entries(columns).map(([name, cards]) => (newColumn(name, cards))),
});

describe('cardRows', () => {
  it('lists the live columns first, work under way ahead of what waits, each in its board order', () => {
    const rows = cardRows(board({
      Backlog: [card('someday')], Todo: [card('next'), card('after')], Review: [card('look')], Doing: [card('now')],
    }), '');
    expect(rows.map((row) => row.name)).toEqual(['now', 'look', 'next', 'after', 'someday']);
  });

  it('puts a column of the board\'s own after the named ones of its type', () => {
    const rows = cardRows(board({ Done: [card('shipped')], Todo: [card('next')], Building: [card('built')], Doing: [card('now')] }), '');
    expect(rows.map((row) => row.name)).toEqual(['now', 'built', 'next', 'shipped']);
  });

  it('puts a finished column last whatever its name', () => {
    const columns = [newColumn('Shipped', [card('shipped')], { type: 'finished' }), newColumn('Parked', [card('parked')])];
    expect(cardRows({ columns }, '').map((row) => row.name)).toEqual(['parked', 'shipped']);
  });

  it('lists only the most recently changed finished cards when nothing has been typed', () => {
    const done = Array.from({ length: RECENT_FINISHED + 5 }, (_, index) =>
      card(`done ${index}`, { updatedAt: new Date(Date.UTC(2026, 0, 1 + index)).toISOString() }));
    const rows = cardRows(board({ Done: done, Cancelled: [card('dropped', { updatedAt: '2026-12-01T00:00:00Z' })] }), '');
    expect(rows).toHaveLength(RECENT_FINISHED);
    expect(rows.slice(0, 2).map((row) => row.name)).toEqual(['dropped', `done ${RECENT_FINISHED + 4}`]);
  });

  it('finds an old finished card once something is typed', () => {
    const done = Array.from({ length: RECENT_FINISHED + 5 }, (_, index) => card(`done ${index}`));
    expect(cardRows(board({ Done: done }), 'done 24').map((row) => row.name)).toEqual(['done 24']);
  });

  it('ranks a live card ahead of an equally matched finished one', () => {
    const rows = cardRows(board({ Done: [card('pty spawn')], Todo: [card('pty grow')] }), 'pty');
    expect(rows.map((row) => row.name)).toEqual(['pty grow', 'pty spawn']);
  });

  it('chips the column and the priority, and says when it changed and its pull request', () => {
    const now = Date.parse('2026-12-23T12:00:00Z');
    const [row] = cardRows(board({ Review: [card('ship it', {
      priority: 'high', branch: 'ship-it', pullRequest: 727, updatedAt: '2026-12-20T12:00:00Z',
    })] }), '', now);
    expect(row.tags?.map((tag) => tag.text)).toEqual(['Review', 'high']);
    expect(row.tags?.[1].className).toContain('priority-high');
    expect(row.detail).toBe('3 days ago · #727');
  });

  it('names the branch when the card has no pull request, and leaves out an age it does not know', () => {
    const [row] = cardRows(board({ Doing: [card('ship it', { branch: 'ship-it' })] }), '');
    expect(row.detail).toBe('ship-it');
  });

  it('previews the description, and says when there is none', () => {
    const rows = cardRows(board({ Todo: [card('written', { notes: 'the why' }), card('bare')] }), '');
    expect(rows.map((row) => row.preview)).toEqual(['the why', 'No description.']);
  });

  it('answers with the card id, which is what puts the selection on it', () => {
    const rows = cardRows(board({ Todo: [card('ship it', { id: 'abc' })] }), 'ship');
    expect(rows[0].choice).toBe('abc');
  });

  it('sorts a tighter title match ahead of a looser one', () => {
    const rows = cardRows(board({ Todo: [card('save the pane typography'), card('pty')] }), 'pty');
    expect(rows.map((row) => row.name)).toEqual(['pty', 'save the pane typography']);
  });

  it('keeps the empty search\'s order between two equally tight title matches', () => {
    const rows = cardRows(board({ Todo: [card('pty resize')], Doing: [card('pty spawn')] }), 'pty');
    expect(rows.map((row) => row.name)).toEqual(['pty spawn', 'pty resize']);
  });

  it('finds a card by a word in its description, and says which line it was on', () => {
    const cards = [card('fix the crash', { notes: 'the quit fires\nnode-pty exits during teardown' })];
    const rows = cardRows(board({ Doing: cards }), 'node-pty');
    expect(rows).toHaveLength(1);
    expect(rows[0].detail).toBe('node-pty exits during teardown');
  });

  it('leads a mention\'s detail with the matched line, ahead of the age and the branch', () => {
    const now = Date.parse('2026-12-23T12:00:00Z');
    const cards = [card('fix the crash', {
      notes: 'node-pty exits during teardown', branch: 'fix-the-crash', updatedAt: '2026-12-23T10:00:00Z',
    })];
    expect(cardRows(board({ Doing: cards }), 'teardown', now)[0].detail)
      .toBe('node-pty exits during teardown · 2 hours ago · fix-the-crash');
  });

  it('falls back to when a card was made when it has no change time', () => {
    const now = Date.parse('2026-12-23T12:00:00Z');
    const rows = cardRows(board({ Done: [
      card('older', { updatedAt: '2026-12-01T12:00:00Z' }), card('made', { createdAt: '2026-12-20T12:00:00Z' }),
    ] }), '', now);
    expect(rows.map((row) => row.name)).toEqual(['made', 'older']);
    expect(rows[0].detail).toBe('3 days ago');
  });

  it('finds a card by a word in its trail', () => {
    const cards = [card('fix the crash', { comments: [{ body: 'the binary was in the wrong folder' }] })];
    expect(cardRows(board({ Doing: cards }), 'binary')[0].detail).toBe('the binary was in the wrong folder');
  });

  // Every title is a subsequence match for a long enough query, so a card that merely mentions the
  // word would otherwise trade places with a card named after it as the query grows.
  it('puts every title match ahead of every card that only mentions the query', () => {
    const cards = [card('mentions it', { notes: 'ship it' }), card('ship it')];
    expect(cardRows(board({ Todo: cards }), 'ship it').map((row) => row.name)).toEqual(['ship it', 'mentions it']);
  });

  it('matches a description as it is written, not letter by letter', () => {
    const cards = [card('a card', { notes: 'the pane typography' })];
    expect(cardRows(board({ Todo: cards }), 'pty')).toEqual([]);
  });

  it('offers a card once, however many of its lines hold the query', () => {
    const cards = [card('a card', { notes: 'pty here\npty there' })];
    expect(cardRows(board({ Todo: cards }), 'pty')).toHaveLength(1);
  });
});
