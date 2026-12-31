import { describe, expect, it } from 'vitest';
import { newColumn, type Board } from './board';
import { formerBoard } from './test-board';
import { withColumnAdded, withColumnRenamed } from './column-changes';
import { columnDeletedNotice, deleteColumnQuestion, nameNote } from './column-work';

const board = formerBoard();
const boardOf = (settings: Record<string, unknown>): Board => ({ columns: Object.entries(settings).map(([name, each]) => newColumn(name, [], each)) });
const renamedNote = (on: Board, from: string, to: string) => nameNote(on, from, withColumnRenamed(on, from, to), to);

describe('nameNote', () => {
  it('says what the column does by its name alone, and nothing for a name that does nothing', () => {
    expect(nameNote(board, 'Backlog', board, 'Backlog')).toBe('By this name alone, a new card with no column waits here.');
    for (const name of ['Todo', 'Ship', 'Doing', 'Review', 'Done']) expect(nameNote(board, name, board, name), name).toBeUndefined();
  });

  it('says that Backlog\'s work ends only when another column takes the cards without one', () => {
    const backlogLast = boardOf({ Todo: { type: 'not started' }, Backlog: { type: 'not started' } });
    expect(renamedNote(backlogLast, 'Backlog', 'Ideas')).toBe('The name Backlog did this, and it ends: a new card with no column waits here.');
    expect(renamedNote(board, 'Backlog', 'Ideas')).toBeUndefined();
  });

  it('says what a new column\'s name begins', () => {
    const small = boardOf({ Todo: { type: 'not started' } });
    expect(nameNote(small, null, withColumnAdded(small, 'Backlog', 'Todo'), 'Backlog')).toBe('By the new name alone, a new card with no column waits here.');
  });
});

describe('deleting a column', () => {
  const linked = boardOf({ Backlog: { type: 'not started' }, Doing: { type: 'in progress', pass: 'Ship', working: 'ship' }, Ship: { type: 'in progress', pullRequestOpened: true }, Ideas: { type: 'not started' } });

  it('asks with the settings that are cleared and the work that ends', () => {
    expect(deleteColumnQuestion(linked, 'Ship')).toBe('Delete the column Ship? These settings name it and are cleared: On pass of Doing, While it works of Doing. This ends: a card comes here when its pull request opens.');
    expect(deleteColumnQuestion(linked, 'Ideas')).toBe('Delete the column Ideas?');
    expect(deleteColumnQuestion(linked, 'Backlog')).toBe('Delete the column Backlog? This ends: a new card with no column waits here.');
  });

  it('says afterwards which settings were cleared', () => {
    expect(columnDeletedNotice(linked, 'Ship')).toContain('cleared: On pass of Doing, While it works of Doing');
    expect(columnDeletedNotice(linked, 'Ideas')).toBe('Ideas is deleted');
  });
});
