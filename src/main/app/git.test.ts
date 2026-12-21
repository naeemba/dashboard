import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { BOARD_FILE_PATH } from '../board/board-store';
import { git as runGit, useGitTestEnvironment } from '../board/create-task-git-fixture';
import { DASHBOARD_FOLDER_NAME } from './dashboard-folder';
import { git, gitUserName, programEnvironment, runProgram, runProgramsOn } from './git';
import { blockingChanges } from '../ship/ship';
import { temporaryFolder } from '../testing/temporary-folder';
import { posixCommandsOnly } from '../testing/windows-skips';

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

describe('programEnvironment', () => {
  const base = { PATH: '/usr/bin:/bin', HOME: '/home/me' };

  it('leaves the process its own environment when nothing is laid over it', () => {
    expect(programEnvironment(base, undefined, undefined)).toBeUndefined();
  });

  it('runs on the login shell\'s PATH, so gh is found from a Dock launch', () => {
    expect(programEnvironment(base, '/opt/homebrew/bin:/usr/bin', undefined)).toEqual({ PATH: '/opt/homebrew/bin:/usr/bin', HOME: '/home/me' });
  });

  it('lets the caller\'s own variables win over both', () => {
    expect(programEnvironment(base, '/opt/homebrew/bin', { PATH: '/mine', DASHBOARD_PROJECT_PATH: '/p' }))
      .toEqual({ PATH: '/mine', HOME: '/home/me', DASHBOARD_PROJECT_PATH: '/p' });
    expect(programEnvironment(base, undefined, { X: '1' })).toEqual({ ...base, X: '1' });
  });
});

describe('runProgramsOn', () => {
  afterEach(() => runProgramsOn(undefined));

  posixCommandsOnly('runs a program from the PATH it was handed, not the process\'s own', async () => {
    const folder = temporaryFolder('dashboard-fake-gh-');
    writeFileSync(join(folder, 'gh'), '#!/bin/sh\necho fake gh\n');
    chmodSync(join(folder, 'gh'), 0o755);
    runProgramsOn(async () => `${folder}:/usr/bin:/bin`);
    expect(await runProgram('gh', ['--version'], folder)).toBe('fake gh');
  });
});

describe('git, run in a folder a cloned project ships', () => {
  it('never takes a bare repository it was not pointed at, nor a command a repository names for fsmonitor', async () => {
    const trap = temporaryFolder('dashboard-git-');
    runGit(trap, 'init', '-q', '--bare');
    runGit(trap, 'config', 'core.fsmonitor', 'touch ran');
    await expect(git(['rev-parse', '--git-dir'], trap)).rejects.toThrow(/cannot use bare repository/);
    const repository = temporaryFolder('dashboard-git-');
    runGit(repository, 'init', '-q');
    runGit(repository, 'config', 'core.fsmonitor', 'touch ran');
    expect(await git(['config', '--get', 'core.fsmonitor'], repository)).toBe('false');
  });
});

describe('gitUserName', () => {
  it('is the repository\'s user.name, and undefined where neither it nor the global config sets one', async () => {
    const repository = temporaryFolder('dashboard-git-');
    runGit(repository, 'init', '-q');
    await expect(gitUserName(repository)).resolves.toBeUndefined();
    runGit(repository, 'config', 'user.name', ' naeemba ');
    await expect(gitUserName(repository)).resolves.toBe('naeemba');
    await expect(gitUserName(temporaryFolder('dashboard-git-'))).resolves.toBeUndefined();
  });
});
