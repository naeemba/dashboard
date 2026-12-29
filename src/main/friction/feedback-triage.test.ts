import { describe, expect, it } from 'vitest';
import { type Board, newColumn } from '../../shared/board/board';
import type { FrictionEntry } from '../../shared/friction/friction-entry';
import { entryId, type TriageRecords } from '../../shared/friction/friction-triage';
import { feedbackTriage, type FeedbackTriagePorts } from './feedback-triage';

const entry: FrictionEntry = { time: '2026-12-04T00:00:00Z', level: 'warn', kind: 'heavy-run', text: 'Nothing ran', command: 'pnpm check' };
const id = entryId(entry);
const other: FrictionEntry = { ...entry, text: 'Nothing ran again', command: 'pnpm test' };
const otherId = entryId(other);
const board: Board = { columns: [newColumn('Doing', [{ id: 'c1-whole', title: 'Fix the guard', notes: '', priority: 'medium', parent: null }])] };

function ports(overrides: Partial<FeedbackTriagePorts> = {}): { ports: FeedbackTriagePorts; records: () => TriageRecords } {
  let records: TriageRecords = {};
  return {
    records: () => records,
    ports: {
      entries: () => [entry, other],
      target: () => ({ ok: true, project: '/work/app.worktrees/card', named: false, commandArguments: [] }),
      checkoutOf: (folder) => (folder === '/work/app.worktrees/card' ? '/work/app' : undefined),
      peekBoard: (project) => (project === '/work/app' ? board : null),
      change: (change) => { records = change(records); },
      now: () => '2026-12-05T00:00:00Z',
      ...overrides,
    },
  };
}

describe('feedback link and handled', () => {
  it('refuses an id the log has not', () => {
    const { ports: given, records } = ports();
    expect(feedbackTriage({ verb: 'handled', entries: [id, 'ffffffff'] }, given)).toMatchObject({ ok: false });
    expect(records()).toEqual({});
  });

  it('ticks an entry handled', () => {
    const { ports: given, records } = ports();
    expect(feedbackTriage({ verb: 'handled', entries: [id, otherId] }, given)).toEqual({ ok: true, line: `${id} handled\n${otherId} handled` });
    expect(records()).toEqual({ [id]: { handled: '2026-12-05T00:00:00Z' }, [otherId]: { handled: '2026-12-05T00:00:00Z' } });
  });

  it('links to the card on the worktree\'s checkout board, not the worktree\'s copy', () => {
    const { ports: given, records } = ports();
    expect(feedbackTriage({ verb: 'link', entries: [id, otherId], card: 'c1', project: null }, given))
      .toEqual({ ok: true, line: `${id} linked to Fix the guard\n${otherId} linked to Fix the guard` });
    const card = { id: 'c1-whole', project: '/work/app' };
    expect(records()).toEqual({ [id]: { card }, [otherId]: { card } });
  });

  it('refuses a target that does not resolve, a board that does not read, and a card it has not', () => {
    const link = { verb: 'link' as const, entries: [id], card: 'c1', project: 'shop' };
    expect(feedbackTriage(link, ports({ target: () => ({ ok: false, message: 'no project shop' }) }).ports)).toEqual({ ok: false, message: 'no project shop' });
    expect(feedbackTriage(link, ports({ checkoutOf: () => undefined }).ports))
      .toEqual({ ok: false, message: 'the board of /work/app.worktrees/card could not be read' });
    expect(feedbackTriage({ ...link, card: 'zz' }, ports().ports)).toEqual({ ok: false, message: 'no card with id zz on the board of /work/app' });
  });
});
