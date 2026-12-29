import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { board } from '../../shared/board/test-board';
import { temporaryFolder } from '../testing/temporary-folder';
import { keepPublishedBoard, publishedBoard } from './published-board';

const FILE = 'dashboard-published-board.json';

describe('the published board', () => {
  it('is read back for the board at HEAD it was kept with, and no other', () => {
    const folder = temporaryFolder('published-board-');
    expect(publishedBoard(folder, 'one')).toBeNull();
    keepPublishedBoard(folder, 'one', board(['a']));
    expect(publishedBoard(folder, 'one')).toEqual(board(['a']));
    expect(publishedBoard(folder, 'two')).toBeNull();
  });

  it('is none when the file does not parse', () => {
    const folder = temporaryFolder('published-board-');
    writeFileSync(join(folder, FILE), '{');
    expect(publishedBoard(folder, 'one')).toBeNull();
  });

  // The board is on origin by then: a throw would have the command make its edit a second time.
  it('throws nothing when the file cannot be written', () => {
    const folder = temporaryFolder('published-board-');
    mkdirSync(join(folder, FILE, 'in the way'), { recursive: true });
    expect(() => { keepPublishedBoard(folder, 'one', board(['a'])); }).not.toThrow();
    expect(publishedBoard(folder, 'one')).toBeNull();
  });
});
