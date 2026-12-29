import { describe, expect, it } from 'vitest';
import { BACKLOG_COLUMN, CANCELLED_COLUMN, DONE_COLUMN, REVIEW_COLUMN, SHIP_COLUMN, TODO_COLUMN } from './board';
import { MANAGER_PROJECT } from '../manager/manager';
import { columnEntry, MOVE_SOURCES, screenMoveEntry, type ColumnEntry, type MoveSource } from './column-entry';

// The table written out, one row per column, source and setting, so a wrong rule fails here rather
// than being computed the same wrong way twice.
const ROWS: [string, MoveSource, boolean, ColumnEntry][] = [
  [SHIP_COLUMN, 'user', true, 'ship'],
  [SHIP_COLUMN, 'user', false, 'ship'],
  [SHIP_COLUMN, 'command', true, 'ship'],
  [SHIP_COLUMN, 'command', false, 'ship'],
  [SHIP_COLUMN, 'automatic', true, 'ship'],
  [SHIP_COLUMN, 'automatic', false, 'ship'],
  [REVIEW_COLUMN, 'user', true, 'review'],
  [REVIEW_COLUMN, 'user', false, 'review'],
  [REVIEW_COLUMN, 'command', true, 'review'],
  [REVIEW_COLUMN, 'command', false, 'review'],
  [REVIEW_COLUMN, 'automatic', true, 'review'],
  [REVIEW_COLUMN, 'automatic', false, 'nothing'],
];
const QUIET_COLUMNS = [BACKLOG_COLUMN, TODO_COLUMN, 'Doing', DONE_COLUMN, CANCELLED_COLUMN];

describe('columnEntry', () => {
  for (const [column, source, autoLoop, entry] of ROWS) {
    it(`${column}, ${source}, autoLoop ${autoLoop ? 'on' : 'off'}: ${entry}`, () => {
      expect(columnEntry({ column: { name: column }, source, autoLoop, projectBoard: true })).toBe(entry);
    });
  }

  it('starts nothing entering any other column', () => {
    for (const column of QUIET_COLUMNS) {
      for (const source of MOVE_SOURCES) {
        for (const autoLoop of [true, false]) {
          expect(columnEntry({ column: { name: column }, source, autoLoop, projectBoard: true })).toBe('nothing');
        }
      }
    }
  });

  it('starts nothing on a board that is not a project\'s own, whatever the column', () => {
    for (const column of [SHIP_COLUMN, REVIEW_COLUMN, ...QUIET_COLUMNS]) {
      for (const source of MOVE_SOURCES) {
        expect(columnEntry({ column: { name: column }, source, autoLoop: true, projectBoard: false })).toBe('nothing');
      }
    }
  });

  it('starts nothing entering an unlisted column, even one named Ship or Review', () => {
    for (const column of [SHIP_COLUMN, REVIEW_COLUMN]) {
      expect(columnEntry({ column: { name: column, unlisted: true }, source: 'user', autoLoop: true, projectBoard: true })).toBe('nothing');
      expect(screenMoveEntry('/work/api', { name: column, unlisted: true }, 1, 2)).toBe('nothing');
    }
  });

  it('runs a column\'s instruction whoever moves the card, in place of the ship or the review', () => {
    for (const name of ['QA', SHIP_COLUMN, REVIEW_COLUMN]) {
      for (const source of MOVE_SOURCES) {
        expect(columnEntry({ column: { name, instruction: '/qa' }, source, autoLoop: false, projectBoard: true })).toBe('run');
      }
    }
    expect(columnEntry({ column: { name: 'QA', instruction: '/qa' }, source: 'user', autoLoop: true, projectBoard: false })).toBe('nothing');
  });

  it('matches a column written by hand in another case, as `board move` does', () => {
    expect(columnEntry({ column: { name: 'ship' }, source: 'command', autoLoop: true, projectBoard: true })).toBe('ship');
    expect(columnEntry({ column: { name: 'REVIEW' }, source: 'command', autoLoop: false, projectBoard: true })).toBe('review');
  });
});

describe('screenMoveEntry', () => {
  it('asks about any move into Ship or Review, from either side', () => {
    expect(screenMoveEntry('/work/api', { name: SHIP_COLUMN }, 1, 2)).toBe('ship');
    expect(screenMoveEntry('/work/api', { name: SHIP_COLUMN }, 3, 2)).toBe('ship');
    expect(screenMoveEntry('/work/api', { name: REVIEW_COLUMN }, 3, 4)).toBe('review');
    expect(screenMoveEntry('/work/api', { name: REVIEW_COLUMN }, 5, 4)).toBe('review');
  });

  it('asks nothing for a card that stayed in its column', () => {
    expect(screenMoveEntry('/work/api', { name: SHIP_COLUMN }, 2, 2)).toBe('nothing');
  });

  it('asks nothing for another column or on the manager\'s board', () => {
    expect(screenMoveEntry('/work/api', { name: 'Doing' }, 2, 3)).toBe('nothing');
    expect(screenMoveEntry(MANAGER_PROJECT.path, { name: SHIP_COLUMN }, 1, 2)).toBe('nothing');
  });
});
