import { describe, expect, it } from 'vitest';
import { newColumn, unlistedColumn } from './board';
import { formerBoard } from './test-board';
import { MANAGER_PROJECT } from '../manager/manager';
import { columnEntry, screenMoveEntry } from './column-entry';

const withInstruction = (name: string) => newColumn(name, [], { type: 'in progress', instruction: '/qa' });

describe('columnEntry', () => {
  it('starts nothing entering a column with no instruction, whatever its name', () => {
    for (const column of formerBoard().columns) expect(columnEntry({ column, projectBoard: true }), column.name).toBe('nothing');
  });

  it('runs a column\'s instruction, whatever its name', () => {
    for (const name of ['QA', 'Ship', 'Review']) expect(columnEntry({ column: withInstruction(name), projectBoard: true })).toBe('run');
  });

  it('starts nothing on a board that is not a project\'s own, or in an unlisted column', () => {
    expect(columnEntry({ column: withInstruction('QA'), projectBoard: false })).toBe('nothing');
    expect(columnEntry({ column: { ...unlistedColumn('QA', []), instruction: '/qa' }, projectBoard: true })).toBe('nothing');
  });
});

describe('screenMoveEntry', () => {
  it('asks about any move into a column with an instruction, from either side, and none into one without', () => {
    expect(screenMoveEntry('/work/api', withInstruction('QA'), 1, 2)).toBe('run');
    expect(screenMoveEntry('/work/api', withInstruction('QA'), 3, 2)).toBe('run');
    expect(screenMoveEntry('/work/api', newColumn('Ship', []), 1, 2)).toBe('nothing');
  });

  it('asks nothing for a card that stayed in its column, or on the manager\'s board', () => {
    expect(screenMoveEntry('/work/api', withInstruction('QA'), 2, 2)).toBe('nothing');
    expect(screenMoveEntry(MANAGER_PROJECT.path, withInstruction('QA'), 1, 2)).toBe('nothing');
  });
});
