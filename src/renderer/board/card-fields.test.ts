import { describe, expect, it } from 'vitest';
import { DEFAULT_PRIORITY, type Board, type Card, newColumn } from '../../shared/board/board';
import { cardFields } from './card-fields';

const now = Date.parse('2026-09-08T12:00:00.000Z');
const DAY = 24 * 60 * 60 * 1000;

function card(fields: Partial<Card> = {}): Card {
  return { id: 'x', title: 'Ship it', notes: '', priority: DEFAULT_PRIORITY, parent: null, ...fields };
}

function board(...cards: Card[]): Board {
  return { columns: [newColumn('Todo', cards)] };
}

function ago(days: number): string {
  return new Date(now - days * DAY).toISOString();
}

const labels = (fields: { label: string }[]) => fields.map((field) => field.label);

const columnRow = { label: 'Column', text: 'Todo', action: { kind: 'pick', field: 'column' } };
const priorityRow = { label: 'Priority', text: 'medium', priority: 'medium', action: { kind: 'pick', field: 'priority' } };
const milestoneRow = (text: string) => ({ label: 'Milestone', text, action: { kind: 'pick', field: 'milestone' } });
const workerRow = (text: string) => ({ label: 'Worked by', text, action: { kind: 'pick', field: 'assignee' } });

describe('cardFields', () => {
  it('draws the four fields a list sets, empty ones too, on a card that carries nothing else', () => {
    expect(cardFields(board(card()), card(), undefined, now)).toEqual([
      columnRow, priorityRow, milestoneRow('none'), workerRow('no one'),
    ]);
  });

  it('names the milestone a card is planned for', () => {
    const planned = card({ milestone: 'v3/beta' });
    expect(cardFields(board(planned), planned, undefined, now)[2]).toEqual(milestoneRow('v3/beta'));
  });

  it('copies the branch, opens the pull request and goes to the parent', () => {
    const parent = card({ id: 'p', title: 'The manager page' });
    const child = card({ parent: 'p', branch: 'fix-the-picker', pullRequest: 14 });
    const url = 'https://github.com/o/r/pull/14';
    expect(cardFields(board(parent, child), child, { status: 'running', url }, now).slice(3)).toEqual([
      { label: 'Branch', text: 'fix-the-picker', action: { kind: 'copy', text: 'fix-the-picker' } },
      { label: 'Pull request', text: '#14 · checks running', action: { kind: 'open', url } },
      workerRow('no one'),
      { label: 'Subtask of', text: 'The manager page', action: { kind: 'go', id: 'p' } },
    ]);
  });

  // Before main has the project's web address, a card gh has not answered for has none to open.
  it('draws a pull request main has no address for as plain text', () => {
    const shipped = card({ pullRequest: 9 });
    expect(cardFields(board(shipped), shipped, { status: 'merged', url: null }, now)[3])
      .toEqual({ label: 'Pull request', text: '#9 · merged' });
    expect(cardFields(board(shipped), shipped, undefined, now)[3]).toEqual({ label: 'Pull request', text: '#9' });
  });

  it('says who is working the card, or the half of it that is known', () => {
    const worked = card({ assignee: 'naeemba', agent: 'terminal 3' });
    expect(cardFields(board(worked), worked, undefined, now)[3]).toEqual(workerRow('naeemba on terminal 3'));
    const byMain = card({ agent: 'main' });
    expect(cardFields(board(byMain), byMain, undefined, now)[3]).toEqual(workerRow('main'));
  });

  it('ages the card both ways, keeping each stamp for the hover', () => {
    const touched = card({ createdAt: ago(30), updatedAt: ago(2) });
    expect(cardFields(board(touched), touched, undefined, now).slice(4)).toEqual([
      { label: 'Created', text: 'last month', exact: ago(30) },
      { label: 'Edited', text: '2 days ago', exact: ago(2) },
    ]);
  });

  // Two stamps seconds apart, the way `n` leaves a card it made three days ago.
  it('says only when it was created while nothing has changed since', () => {
    const fresh = card({ createdAt: new Date(now - 3 * DAY - 9000).toISOString(), updatedAt: ago(3) });
    expect(labels(cardFields(board(fresh), fresh, undefined, now))).toEqual(['Column', 'Priority', 'Milestone', 'Worked by', 'Created']);
  });

  // A hand-typed date the clock cannot read.
  it('says nothing about a date it cannot read', () => {
    const guessed = card({ createdAt: 'last tuesday' });
    expect(labels(cardFields(board(guessed), guessed, undefined, now))).toEqual(['Column', 'Priority', 'Milestone', 'Worked by']);
  });
});
