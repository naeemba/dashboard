import { chmodSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import type { Board } from '../../shared/board/board';
import { formerBoard } from '../../shared/board/test-board';
import { BOARD_FILE_PATH, BOARD_FOLDER_PATH, writeBoard } from './board-store';
import { boardOn as boardOnBranch, clone, dropsFirstConnection, git, remote, useGitTestEnvironment, writeLegacyBoard } from './create-task-git-fixture';
import { FETCH_TIMEOUT, SYNC_ATTEMPTS } from './board-sync';
import { runCreateTask } from './create-task-program';
import { posixCommandsOnly } from '../testing/windows-skips';
import { temporaryFolder } from '../testing/temporary-folder';

// Real git, against a bare repository standing in for the remote: what the program promises is
// about git — the card lands on the default branch there, and the branch it was run from is left
// exactly as it was — so nothing short of git can check it.

useGitTestEnvironment();

function boardOn(bare: string): Board {
  const board = boardOnBranch(bare);
  if (board === null) throw new Error('no board on main');
  return board;
}

async function run(directory: string, ...commandArguments: string[]): Promise<{ code: number; stdout: string; stderr: string }> {
  let stdout = '';
  let stderr = '';
  vi.spyOn(process.stdout, 'write').mockImplementation((text) => { stdout += String(text); return true; });
  vi.spyOn(process.stderr, 'write').mockImplementation((text) => { stderr += String(text); return true; });
  const code = await runCreateTask(commandArguments, directory);
  vi.restoreAllMocks();
  return { code, stdout, stderr };
}

// A hook on the bare remote that counts the pushes reaching it in `pushes`.
function remoteHook(bare: string, name: string, body: string): void {
  const hook = join(bare, 'hooks', name);
  writeFileSync(hook, `#!/bin/sh\necho >> "$GIT_DIR/pushes"\n${body}\n`);
  chmodSync(hook, 0o755);
}

function pushesTo(bare: string): number {
  try {
    return readFileSync(join(bare, 'pushes'), 'utf8').length;
  } catch {
    return 0;
  }
}

// Another writer that moves main while each of the first `races` pushes is under way, the way a
// second push landing first does: the remote answers "incorrect old value provided" (git 2.51 and
// later) or "is at <sha> but expected <sha>" (older git).
function racingWriter(bare: string, checkout: string, races: number): void {
  const commits: string[] = [];
  git(checkout, 'checkout', '--quiet', 'main');
  for (let race = 0; race < races; race += 1) {
    git(checkout, 'commit', '--quiet', '--allow-empty', '-m', `other writer ${race}`);
    commits.push(git(checkout, 'rev-parse', 'HEAD'));
  }
  git(checkout, 'push', '--quiet', 'origin', 'HEAD:refs/heads/other');
  git(checkout, 'reset', '--quiet', '--hard', 'origin/main');
  git(checkout, 'checkout', '--quiet', 'feature');
  writeFileSync(join(bare, 'racing'), commits.map((commit) => `${commit}\n`).join(''));
  remoteHook(bare, 'update', [
    'next=$(head -n 1 "$GIT_DIR/racing")',
    '[ -z "$next" ] && exit 0',
    'tail -n +2 "$GIT_DIR/racing" > "$GIT_DIR/racing.next" && mv "$GIT_DIR/racing.next" "$GIT_DIR/racing"',
    'git update-ref refs/heads/main "$next"',
  ].join('\n'));
}

describe('runCreateTask', () => {
  it('files the card with its title, notes and priority on main, and leaves the branch alone', async () => {
    const bare = remote();
    const checkout = clone(bare, true);
    const head = git(checkout, 'rev-parse', 'HEAD');

    const result = await run(checkout, '--title', 'Fix the thing', '--notes', 'It breaks', '--priority', 'high');

    expect(result).toMatchObject({ code: 0, stderr: '' });
    expect(result.stdout).toMatch(/Backlog {2}Fix the thing {2}on main \([0-9a-f]{8}\)/);
    const [card] = boardOn(bare).columns.flatMap((column) => column.cards);
    expect(card).toMatchObject({ title: 'Fix the thing', notes: 'It breaks', priority: 'high' });
    expect(git(bare, 'log', '-1', '--format=%s', 'main')).toBe('board: add "Fix the thing"');
    // main was still on board.json: the one commit moves it into the folder, old file and all.
    expect(git(bare, 'show', '--name-status', '--format=', 'main').split('\n').sort()).toEqual([
      `A\t${BOARD_FOLDER_PATH}/cards/${card.id.slice(0, 8)}-fix-the-thing.md`,
      `A\t${BOARD_FOLDER_PATH}/column-settings.json`,
      `A\t${BOARD_FOLDER_PATH}/columns.json`,
      `D\t${BOARD_FILE_PATH}`,
    ]);
    expect(git(checkout, 'rev-parse', '--abbrev-ref', 'HEAD')).toBe('feature');
    expect(git(checkout, 'rev-parse', 'HEAD')).toBe(head);
    expect(git(checkout, 'status', '--porcelain')).toBe('');
    // No worktree was made for it.
    expect(git(checkout, 'worktree', 'list').split('\n')).toHaveLength(1);
  });

  it('files on the remote --remote names, not origin', async () => {
    const bare = remote();
    const checkout = clone(bare, false);
    const second = remote();
    git(checkout, 'remote', 'add', 'gitlab', second);
    git(checkout, 'checkout', '--quiet', 'main');
    writeBoard(checkout, formerBoard());
    git(checkout, 'add', BOARD_FOLDER_PATH);
    git(checkout, 'commit', '--quiet', '-m', 'board');
    git(checkout, 'push', '--quiet', 'gitlab', 'main');
    git(checkout, 'fetch', '--quiet', 'gitlab');
    git(checkout, 'checkout', '--quiet', 'feature');

    expect((await run(checkout, '--title', 'On GitLab', '--remote', 'gitlab')).code).toBe(0);

    expect(boardOn(second).columns.flatMap((column) => column.cards).map((card) => card.title)).toEqual(['On GitLab']);
    expect(boardOnBranch(bare)).toBeNull();
  });

  it('files on the only remote with no --remote when it is not called origin', async () => {
    const bare = remote();
    const checkout = clone(bare, true);
    git(checkout, 'remote', 'rename', 'origin', 'gitlab');

    expect((await run(checkout, '--title', 'On GitLab')).code).toBe(0);

    expect(boardOn(bare).columns.flatMap((column) => column.cards).map((card) => card.title)).toEqual(['On GitLab']);
  });

  it('refuses, naming --seed, when the default branch has no board', async () => {
    const bare = remote();
    const checkout = clone(bare, false);
    const before = git(bare, 'rev-parse', 'main');

    const result = await run(checkout, '--title', 'x');

    expect(result.code).toBe(1);
    expect(result.stderr).toBe(
      "create-task: origin/main has no board (.dashboard/board or .dashboard/board.json). Re-run with --seed to create it there, from this worktree's copy if it has one. Check first that it was not lost in a merge.\n",
    );
    expect(git(bare, 'rev-parse', 'main')).toBe(before);
  });

  it('creates the board with --seed from the local copy', async () => {
    const bare = remote();
    const checkout = clone(bare, false);
    const local = formerBoard();
    local.columns[0].name = 'Ideas';
    writeLegacyBoard(checkout, local);

    expect((await run(checkout, '--title', 'Seeded', '--seed')).code).toBe(0);

    expect(boardOn(bare).columns.map((column) => column.name)).toContain('Ideas');
    // Left as it was: the seed is read, not moved.
    expect(readFileSync(join(checkout, BOARD_FILE_PATH), 'utf8')).toContain('Ideas');
  });

  it('names a remote it cannot find a default branch on', async () => {
    const checkout = clone(remote(), true);
    expect(await run(checkout, '--title', 'x', '--remote', 'nope')).toEqual({
      code: 1, stdout: '', stderr: 'create-task: cannot work out which branch on nope is the main one; name it with `dashboard project set <project> --base <branch>` (or <remote>/<branch>)\n',
    });
  });

  it('refuses, and leaves main alone, when the board there does not parse', async () => {
    const bare = remote();
    const checkout = clone(bare, true);
    git(checkout, 'checkout', '--quiet', 'main');
    writeFileSync(join(checkout, BOARD_FILE_PATH), '{');
    git(checkout, 'commit', '--quiet', '-am', 'broken');
    git(checkout, 'push', '--quiet', 'origin', 'main');
    git(checkout, 'checkout', '--quiet', 'feature');
    const before = git(bare, 'rev-parse', 'main');

    expect(await run(checkout, '--title', 'x')).toEqual({
      code: 1, stdout: '', stderr: 'create-task: origin/main has board files that do not parse (.dashboard/board.json); fix them there first\n',
    });
    expect(git(bare, 'rev-parse', 'main')).toBe(before);
  });

  it("prints the add's own refusal, and pushes nothing, for a column the board does not have", async () => {
    const bare = remote();
    const checkout = clone(bare, true);
    const before = git(bare, 'rev-parse', 'main');

    const result = await run(checkout, '--title', 'x', '--column', 'Nowhere');

    expect(result.code).toBe(1);
    expect(result.stderr).toMatch(/^create-task: .*Nowhere/);
    expect(git(bare, 'rev-parse', 'main')).toBe(before);
  });

  it('pushes nothing on --dry-run', async () => {
    const bare = remote();
    const checkout = clone(bare, true);
    const before = git(bare, 'rev-parse', 'main');

    const result = await run(checkout, '--title', 'Not yet', '--dry-run');

    expect(result.code).toBe(0);
    expect(result.stdout).toContain('(dry run) would add');
    expect(git(bare, 'rev-parse', 'main')).toBe(before);
  });

  it('fetches and pushes again when another writer moved main mid-push', async () => {
    const bare = remote();
    const checkout = clone(bare, true);
    racingWriter(bare, checkout, 1);

    expect((await run(checkout, '--title', 'After the race')).code).toBe(0);

    expect(pushesTo(bare)).toBe(2);
    expect(git(bare, 'log', '-1', '--format=%s', 'main^')).toBe('other writer 0');
    expect(boardOn(bare).columns.flatMap((column) => column.cards).map((card) => card.title)).toEqual(['After the race']);
  });

  it('says so when it loses the race on every try', async () => {
    const bare = remote();
    const checkout = clone(bare, true);
    racingWriter(bare, checkout, SYNC_ATTEMPTS);

    expect(await run(checkout, '--title', 'x')).toEqual({
      code: 1, stdout: '', stderr: `create-task: the push to origin/main lost a race to another writer on the last of ${SYNC_ATTEMPTS} tries\n`,
    });
    expect(pushesTo(bare)).toBe(SYNC_ATTEMPTS);
  });

  posixCommandsOnly('fetches again when the connection dropped on the fetch', async () => {
    const bare = remote();
    const checkout = clone(bare, true);
    dropsFirstConnection(checkout, 'upload-pack');

    expect((await run(checkout, '--title', 'Flaky')).code).toBe(0);
    expect(boardOn(bare).columns.flatMap((column) => column.cards).map((card) => card.title)).toEqual(['Flaky']);
  });

  posixCommandsOnly('files the card once when the connection dropped after the push landed', async () => {
    const bare = remote();
    const checkout = clone(bare, true);
    dropsFirstConnection(checkout, 'receive-pack');

    expect((await run(checkout, '--title', 'Once')).code).toBe(0);
    expect(boardOn(bare).columns.flatMap((column) => column.cards).map((card) => card.title)).toEqual(['Once']);
  });

  // A remote that never answers, the way one does offline until ssh gives up minutes later. The sleep
  // lets go of the stderr git hands it, so git killed on its timeout is the end of it.
  posixCommandsOnly('gives up on a fetch that gets no answer within FETCH_TIMEOUT, and pushes nothing', async () => {
    const bare = remote();
    const checkout = clone(bare, true);
    const script = join(temporaryFolder('create-task-silent-'), 'upload-pack');
    writeFileSync(script, '#!/bin/sh\nexec sleep 60 2>/dev/null\n');
    chmodSync(script, 0o755);
    git(checkout, 'config', 'remote.origin.uploadpack', script);
    const before = git(bare, 'rev-parse', 'main');
    const started = Date.now();

    expect(await run(checkout, '--title', 'Offline')).toEqual({
      code: 1, stdout: '', stderr: `create-task: cannot fetch origin/main: stopped after ${FETCH_TIMEOUT / 1000} seconds\n`,
    });
    // One fetch, not three: a fetch that ran out of time is not tried again.
    expect(Date.now() - started).toBeLessThan(2 * FETCH_TIMEOUT);
    expect(git(bare, 'rev-parse', 'main')).toBe(before);
  });

  // A hook on origin that outlasts PUSH_TIMEOUT after the ref moved: git push waits on it, is killed,
  // and the next try finds the card already there.
  posixCommandsOnly('files the card once when the push ran out of time after it landed', async () => {
    const bare = remote();
    const checkout = clone(bare, true);
    remoteHook(bare, 'post-receive', '[ "$(wc -c < "$GIT_DIR/pushes")" -gt 1 ] || exec sleep 60 >/dev/null 2>&1');

    expect((await run(checkout, '--title', 'Slow')).code).toBe(0);
    expect(pushesTo(bare)).toBe(1);
    expect(boardOn(bare).columns.flatMap((column) => column.cards).map((card) => card.title)).toEqual(['Slow']);
  });

  // The first push's ref moves late, after the second try fetched: the second push then loses the race
  // to the first, and the third try's fetch holds the first try's commit, not the last one pushed.
  posixCommandsOnly('files the card once when an earlier push landed after the next try fetched', async () => {
    const bare = remote();
    const checkout = clone(bare, true);
    const folder = temporaryFolder('create-task-late-');
    const script = join(folder, 'receive-pack');
    writeFileSync(script, [
      '#!/bin/sh',
      `if [ -e "${folder}/late" ]; then git --git-dir="$1" update-ref refs/heads/main "$(cat "${folder}/late")"; rm "${folder}/late"; exec git-receive-pack "$@"; fi`,
      `if [ -e "${folder}/done" ]; then exec git-receive-pack "$@"; fi`,
      `touch "${folder}/done"`,
      'before=$(git --git-dir="$1" rev-parse main)',
      'git-receive-pack "$@"',
      `git --git-dir="$1" rev-parse main > "${folder}/late"`,
      'git --git-dir="$1" update-ref refs/heads/main "$before"',
      'echo "Connection closed by 127.0.0.1 port 22" >&2',
      'exit 255',
      '',
    ].join('\n'));
    chmodSync(script, 0o755);
    git(checkout, 'config', 'remote.origin.receivepack', script);

    expect((await run(checkout, '--title', 'Late')).code).toBe(0);
    expect(boardOn(bare).columns.flatMap((column) => column.cards).map((card) => card.title)).toEqual(['Late']);
  });

  it("prints git's sentence and pushes once when the remote declines the push", async () => {
    const bare = remote();
    const checkout = clone(bare, true);
    remoteHook(bare, 'pre-receive', 'echo "main is protected" >&2\nexit 1');
    const before = git(bare, 'rev-parse', 'main');

    const result = await run(checkout, '--title', 'x');

    expect(result.code).toBe(1);
    expect(result.stderr).toContain('main is protected');
    expect(result.stderr).toContain('pre-receive hook declined');
    expect(pushesTo(bare)).toBe(1);
    expect(git(bare, 'rev-parse', 'main')).toBe(before);
  });
});
