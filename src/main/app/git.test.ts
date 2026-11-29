import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { BOARD_FILE_PATH } from '../board/board-store';
import { git as runGit, useGitTestEnvironment } from '../board/create-task-git-fixture';
import { DASHBOARD_FOLDER_NAME } from './dashboard-folder';
import { git } from './git';
import { blockingChanges } from '../ship/ship';
import { temporaryFolder } from '../testing/temporary-folder';

// A real repository rather than a mocked child process: what is pinned here is what git prints and
// what we keep of it, and a mock prints back whatever the test already believes. The machine's own
// git config is shut out by the fixture.
useGitTestEnvironment();

function repositoryWithAnEditedBoard(): string {
  const repository = temporaryFolder('dashboard-git-');
  runGit(repository, 'init', '-q');
  mkdirSync(join(repository, DASHBOARD_FOLDER_NAME), { recursive: true });
  const board = join(repository, BOARD_FILE_PATH);
  writeFileSync(board, 'committed\n');
  runGit(repository, 'add', '.');
  runGit(repository, 'commit', '-qm', 'first');
  writeFileSync(board, 'changed since\n');
  return repository;
}

// Built once: neither test writes to it, and the three git processes are the whole cost of this file.
let repository = '';
beforeAll(() => { repository = repositoryWithAnEditedBoard(); });

describe('git', () => {
  it('keeps the blank column an unstaged change starts with', async () => {
    expect(await git(['status', '--porcelain'], repository)).toBe(` M ${BOARD_FILE_PATH}`);
  });

  // The seam, which is where this went wrong: both halves were tested on their own and both passed,
  // while the string one handed the other was one character short. A ship reading its own board move
  // as somebody's uncommitted work refused every card it was given.
  it('hands blockingChanges a board change it still recognises', async () => {
    expect(blockingChanges(await git(['status', '--porcelain'], repository))).toEqual([]);
  });
});
