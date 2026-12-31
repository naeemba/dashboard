import { describe, expect, it } from 'vitest';
import { BACKLOG_COLUMN, CANCELLED_COLUMN, DONE_COLUMN, REVIEW_COLUMN, SHIP_COLUMN, TODO_COLUMN } from './board';
import { MANAGER_PROJECT } from '../manager/manager';
import { columnEntry, screenMoveEntry } from './column-entry';

const QUIET_COLUMNS = [BACKLOG_COLUMN, TODO_COLUMN, 'Doing', REVIEW_COLUMN, DONE_COLUMN, CANCELLED_COLUMN];

describe('columnEntry', () => {
  it('ships a card entering Ship, whatever case it is written in', () => {
    for (const name of [SHIP_COLUMN, 'ship']) expect(columnEntry({ column: { name }, projectBoard: true })).toBe('ship');
  });

  it('starts nothing entering any other column', () => {
    for (const name of QUIET_COLUMNS) expect(columnEntry({ column: { name }, projectBoard: true })).toBe('nothing');
  });

  it('starts nothing on a board that is not a project\'s own, whatever the column', () => {
    for (const name of [SHIP_COLUMN, ...QUIET_COLUMNS]) expect(columnEntry({ column: { name }, projectBoard: false })).toBe('nothing');
  });

  it('starts nothing entering an unlisted column, even one named Ship', () => {
    expect(columnEntry({ column: { name: SHIP_COLUMN, unlisted: true }, projectBoard: true })).toBe('nothing');
    expect(screenMoveEntry('/work/api', { name: SHIP_COLUMN, unlisted: true }, 1, 2)).toBe('nothing');
  });

  it('runs a column\'s instruction, Review\'s among them, and in place of the ship', () => {
    for (const name of ['QA', SHIP_COLUMN, REVIEW_COLUMN]) {
      expect(columnEntry({ column: { name, instruction: '/qa' }, projectBoard: true })).toBe('run');
    }
    expect(columnEntry({ column: { name: 'QA', instruction: '/qa' }, projectBoard: false })).toBe('nothing');
  });
});

describe('screenMoveEntry', () => {
  it('asks about any move into Ship, from either side, and none into Review', () => {
    expect(screenMoveEntry('/work/api', { name: SHIP_COLUMN }, 1, 2)).toBe('ship');
    expect(screenMoveEntry('/work/api', { name: SHIP_COLUMN }, 3, 2)).toBe('ship');
    expect(screenMoveEntry('/work/api', { name: REVIEW_COLUMN }, 3, 4)).toBe('nothing');
  });

  it('asks nothing for a card that stayed in its column', () => {
    expect(screenMoveEntry('/work/api', { name: SHIP_COLUMN }, 2, 2)).toBe('nothing');
  });

  it('asks nothing for another column or on the manager\'s board', () => {
    expect(screenMoveEntry('/work/api', { name: 'Doing' }, 2, 3)).toBe('nothing');
    expect(screenMoveEntry(MANAGER_PROJECT.path, { name: SHIP_COLUMN }, 1, 2)).toBe('nothing');
  });
});
