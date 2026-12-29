import { describe, expect, it } from 'vitest';
import { type Board, type Card, newColumn } from '../../shared/board/board';
import type { FrictionEntry } from '../../shared/friction/friction-entry';
import { linkRows, withCardFrom } from './friction-card';
import { groupedEntries } from '../../shared/friction/friction-triage';

const card = (id: string, title: string): Card => ({ id, title, notes: '', priority: 'medium', parent: null });
const board = (cards: Record<string, Card[]>): Board => ({ columns: Object.entries(cards).map(([name, each]) => (newColumn(name, each))) });
const app = { project: { name: 'dashboard', path: '/work/dashboard' }, board: board({ Backlog: [card('c1', 'Guard reads wrappers')], Done: [card('c2', 'Friction log')] }) };
const shop = { project: { name: 'shop', path: '/work/shop' }, board: null };

describe('the link picker', () => {
  it('lists the open cards, then a new card on each board read, the entry\'s own first', () => {
    const own = { project: { name: 'shop', path: '/work/shop' }, board: board({ Backlog: [] }) };
    expect(linkRows([app, own], '', '/work/shop').map((row) => [row.name, row.detail])).toEqual([
      ['Guard reads wrappers', 'dashboard · Backlog'],
      ['New card in shop…', 'made from this entry, in Backlog'],
      ['New card in dashboard…', 'made from this entry, in Backlog'],
    ]);
    // A board that could not be read: no new card on it, which could only fail.
    expect(linkRows([app, shop], '', '/work/shop').map((row) => row.name)).toEqual(['Guard reads wrappers', 'New card in dashboard…']);
  });

  it('searches the finished cards too once something is typed', () => {
    const rows = linkRows([app], 'friction', undefined);
    expect(rows[0]).toMatchObject({ name: 'Friction log', choice: { kind: 'card', card: { id: 'c2', project: '/work/dashboard' } } });
    expect(rows.at(-1)?.choice).toEqual({ kind: 'new', project: '/work/dashboard' });
  });
});

describe('a card made from an entry', () => {
  const entry = (time: string): FrictionEntry => ({
    time, level: 'warn', kind: 'heavy-run', text: 'Nothing ran: a whole suite', command: `pnpm check ${'x'.repeat(120)}`, project: '/work/shop',
  });

  it('goes to the bottom of Backlog, its title cut, its description the entry', () => {
    const [group] = groupedEntries([entry('2026-12-01T00:00:00Z'), entry('2026-12-04T00:00:00Z')]);
    const made = withCardFrom(app.board, 'new', group).columns[0].cards[1];
    expect(made.id).toBe('new');
    expect(made.title).toHaveLength(100);
    expect(made.title.startsWith('Heavy-run guard refused: pnpm check')).toBe(true);
    expect(made.notes.split('\n')).toEqual([
      `From the friction log, entry ${group.id} (heavy-run, warn), seen 2 times, first 2026-12-01T00:00:00Z, last 2026-12-04T00:00:00Z in shop.`,
      '',
      `Call: ${group.latest.command}`,
      '',
      'Nothing ran: a whole suite',
    ]);
  });

  it('says once for an entry seen once, and leaves out a call it has not', () => {
    const [group] = groupedEntries([{ time: '2026-12-04T00:00:00Z', level: 'info', kind: 'feedback', text: 'short' }]);
    const made = withCardFrom(app.board, 'new', group).columns[0].cards[1];
    expect(made.title).toBe('short');
    expect(made.notes).toBe(`From the friction log, entry ${group.id} (feedback, info), seen once, last 2026-12-04T00:00:00Z.\n\nshort`);
  });
});
