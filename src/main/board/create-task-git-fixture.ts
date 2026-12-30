import { execFileSync } from 'node:child_process';
import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { afterAll, beforeAll, vi } from 'vitest';
import type { Board } from '../../shared/board/board';
import { formerBoard } from '../../shared/board/test-board';
import { BOARD_FILE_PATH, peekBoard } from './board-store';
import { temporaryFolder } from '../testing/temporary-folder';

// Real git for the create-task tests, against a bare repository standing in for the remote. Not a
// .test.ts, so vitest runs it only through the files that import it.

const testEnvironment = {
  GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 'test@example.com',
  GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 'test@example.com',
  // The machine's own git config shut out, as in git.test.ts: a global gpgsign or hooksPath would
  // make this fail on one laptop with nothing about the code changed. The program inherits it.
  GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null',
};

// What a test that runs real git may take. Its work is a dozen git processes, not code: on the
// Windows runner, or at a load of 100, vitest's 5 s default timed out a test that had not hung.
export const GIT_TEST_TIMEOUT_MS = 60_000;

// The environment above for the file or describe it is called in, put back after it, and
// GIT_TEST_TIMEOUT_MS for every test and hook collected after the call, to the end of the file;
// vitest restores its own config before the next file. The one place a real-git test gets its time.
export function useGitTestEnvironment(): void {
  vi.setConfig({ testTimeout: GIT_TEST_TIMEOUT_MS, hookTimeout: GIT_TEST_TIMEOUT_MS });
  const savedEnvironment = Object.fromEntries(Object.keys(testEnvironment).map((name) => [name, process.env[name]]));
  beforeAll(() => {
    Object.assign(process.env, testEnvironment);
  });
  afterAll(() => {
    for (const [name, value] of Object.entries(savedEnvironment)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });
}

export function git(directory: string, ...commandArguments: string[]): string {
  return execFileSync('git', commandArguments, { cwd: directory, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

export function remote(): string {
  const bare = temporaryFolder('create-task-remote-');
  git(bare, 'init', '--quiet', '--bare', '-b', 'main');
  return bare;
}

// The board on a branch of `bare`, read the way the app reads one, or null when it has none.
export function boardOn(bare: string, branch = 'main'): Board | null {
  const checkout = temporaryFolder('create-task-read-');
  git(checkout, 'clone', '--quiet', '--branch', branch, bare, '.');
  return peekBoard(checkout);
}

// A board.json as every project kept it before cards had files of their own — what the default
// branch of a repository the app has not written to since holds.
export function writeLegacyBoard(checkout: string, board: Board = formerBoard()): void {
  mkdirSync(dirname(join(checkout, BOARD_FILE_PATH)), { recursive: true });
  writeFileSync(join(checkout, BOARD_FILE_PATH), `${JSON.stringify(board, null, 2)}\n`);
}

// A clone of `bare` standing on a feature branch with a change it has not committed.
export function clone(bare: string, withBoard: boolean): string {
  const checkout = temporaryFolder('create-task-checkout-');
  git(checkout, 'clone', '--quiet', bare, '.');
  git(checkout, 'checkout', '--quiet', '-b', 'main');
  if (withBoard) writeLegacyBoard(checkout);
  git(checkout, 'commit', '--quiet', '--allow-empty', '-m', 'start');
  if (withBoard) {
    git(checkout, 'add', BOARD_FILE_PATH);
    git(checkout, 'commit', '--quiet', '-m', 'board');
  }
  git(checkout, 'push', '--quiet', 'origin', 'main');
  git(checkout, 'remote', 'set-head', 'origin', 'main');
  git(checkout, 'checkout', '--quiet', '-b', 'feature');
  return checkout;
}

// origin's end of the connection, `upload-pack` for a fetch or `receive-pack` for a push, dropping
// the connection the first time it runs: before it serves anything, or once the push has landed.
export function dropsFirstConnection(checkout: string, side: 'upload-pack' | 'receive-pack'): void {
  const folder = temporaryFolder('board-sync-flaky-');
  const script = join(folder, side);
  writeFileSync(script, [
    '#!/bin/sh',
    `if [ -e "${folder}/dropped" ]; then exec git-${side} "$@"; fi`,
    `touch "${folder}/dropped"`,
    ...(side === 'receive-pack' ? ['git-receive-pack "$@"'] : []),
    'echo "Connection closed by 127.0.0.1 port 22" >&2',
    'exit 255',
    '',
  ].join('\n'));
  chmodSync(script, 0o755);
  git(checkout, 'config', `remote.origin.${side.replace('-', '')}`, script);
}
