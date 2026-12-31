import { mkdirSync, readdirSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { addCard, newColumn, type Board } from '../../shared/board/board';
import { formerBoard } from '../../shared/board/test-board';
import { BOARD_FOLDER_PATH, EXPLANATION_FOR_AGENTS, readBoard, seedBoardDirectory, writeBoard } from './board-store';
import { BOARD_REQUEST } from './board-cli';
import { runBoardFile, runBoardProgram } from './board-program';
import { GUIDE_READER_VARIABLE } from '../agents/instructions/guide-reader';
import { FEATURES_VARIABLE } from '../features/switches';
import { ALL_ON } from '../../shared/features/feature-switches';
import { setFeatureSwitches } from '../../shared/features/is-feature-on';
import { askNeverStarting, askRunningApp } from '../workers/session-socket';
import { realPath } from '../app/real-path';
import { runGuardProgram } from '../workflow/guard-program';
import { temporaryFolder } from '../testing/temporary-folder';
import { syncBoard } from './board-sync-git';
import { boardOn, clone, git, remote, useGitTestEnvironment } from './create-task-git-fixture';

// The `board` command's write is committed, so its read must not salvage: a rename would leave the
// second run a clean board, and the next `git add -A` would commit the card as deleted.

vi.mock('../workflow/guard-program', () => ({ runGuardProgram: vi.fn(async () => 0) }));
vi.mock('../workers/session-socket', async (original) => ({ ...await original<typeof import('../workers/session-socket')>(), askRunningApp: vi.fn(async () => 0), askNeverStarting: vi.fn(async () => ({ ok: false, output: 'no app is running' })) }));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  setFeatureSwitches(ALL_ON);
});

describe('the board command over a card file that does not parse', () => {
  it('refuses on every run and leaves the file under its own name', async () => {
    const project = temporaryFolder('board-program-');
    writeBoard(project, addCard(formerBoard(), { column: 1, card: 0 }, 'card', 'the card').board);
    const cards = join(project, BOARD_FOLDER_PATH, 'cards');
    writeFileSync(join(cards, 'broken.json'), '{ "id": "broken", }');
    vi.spyOn(process, 'cwd').mockReturnValue(project);
    const stderr = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    vi.spyOn(process.stdout, 'write').mockReturnValue(true);
    for (let run = 0; run < 2; run += 1) {
      // A file edit: move, ship and review are the app's, and card.move refuses the same way there.
      expect(await runBoardProgram(['set', 'card', '--priority', 'high'])).toBe(1);
      expect(String(stderr.mock.calls.at(-1)?.[0])).toContain(join(cards, 'broken.json'));
    }
    expect(readdirSync(cards).filter((name) => name.startsWith('broken'))).toEqual(['broken.json']);
  });
});

describe('a board move that edits the files itself', () => {
  it.each([
    ['refuses while the app says a run is on the card', { ok: true, output: 'the run of QA is not over' }, 1, 'Todo'],
    ['goes on when the app says none is', { ok: true, output: '' }, 0, 'Doing'],
    ['goes on when no app answers, or one that does not know the question', { ok: false, output: 'the board request was not one the app could read' }, 0, 'Doing'],
  ])('%s', async (_what, reply, code, column) => {
    const project = temporaryFolder('board-program-');
    writeBoard(project, addCard(formerBoard(), { column: 1, card: 0 }, 'card', 'the card').board);
    vi.spyOn(process, 'cwd').mockReturnValue(project);
    vi.spyOn(process.stdout, 'write').mockReturnValue(true);
    const stderr = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    vi.mocked(askNeverStarting).mockResolvedValueOnce(reply);
    expect(await runBoardProgram(['move', 'card', 'Doing'])).toBe(code);
    expect(askNeverStarting).toHaveBeenLastCalledWith([BOARD_REQUEST, 'held', project, 'card'], project);
    expect(readBoard(project, false).board.columns.find(({ cards }) => cards.length > 0)?.name).toBe(column);
    if (code === 1) expect(String(stderr.mock.calls.at(-1)?.[0])).toBe(`${reply.output}\n`);
  });
});

describe('board column set where columns are not set up', () => {
  it.each([
    ['in a worker\'s pane', '0:1', undefined],
    ['in the sandbox, which has no pane to know it by', undefined, 'worker'],
  ])('is refused to a worker %s, and leaves the board as it was', async (_where, pane, reader) => {
    const project = temporaryFolder('board-program-');
    writeBoard(project, formerBoard());
    vi.stubEnv('DASHBOARD_PANE', pane);
    vi.stubEnv(GUIDE_READER_VARIABLE, reader);
    vi.spyOn(process, 'cwd').mockReturnValue(project);
    const stderr = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    expect(await runBoardProgram(['column', 'set', 'QA', '--instruction', '/qa'])).toBe(1);
    expect(String(stderr.mock.calls.at(-1)?.[0])).toContain('Only main sets up the board\'s columns');
    expect(readBoard(project, false).board.columns.map(({ name }) => name)).not.toContain('QA');
  });

  it('is refused to main in a worktree, and leaves the board as it was', async () => {
    const checkout = join(temporaryFolder('board-program-'), 'api');
    const worktree = join(`${checkout}.worktrees`, 'card');
    for (const folder of [join(checkout, '.git', 'worktrees', 'card'), worktree]) mkdirSync(folder, { recursive: true });
    writeFileSync(join(worktree, '.git'), `gitdir: ${join(checkout, '.git', 'worktrees', 'card')}\n`);
    writeBoard(worktree, formerBoard());
    vi.stubEnv('DASHBOARD_PANE', '0:0');
    vi.stubEnv(GUIDE_READER_VARIABLE, undefined);
    vi.spyOn(process, 'cwd').mockReturnValue(worktree);
    const stderr = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    expect(await runBoardProgram(['column', 'set', 'QA', '--instruction', '/qa'])).toBe(1);
    expect(String(stderr.mock.calls.at(-1)?.[0])).toContain('Only a project\'s own board has columns to set up');
    expect(readBoard(worktree, false).board.columns.map(({ name }) => name)).not.toContain('QA');
  });
});

describe('the board command on a board git tracks', () => {
  useGitTestEnvironment();

  // Doing, not Review or Ship: a move into those asks the running app, and no test may.
  it('moves the card on origin from a worktree, and leaves the worktree as it was', async () => {
    const bare = remote();
    const checkout = clone(bare, false);
    git(checkout, 'checkout', '--quiet', 'main');
    seedBoardDirectory(checkout);
    writeBoard(checkout, addCard(formerBoard(), { column: 1, card: 0 }, 'card', 'the card').board);
    git(checkout, 'add', '-A');
    git(checkout, 'commit', '--quiet', '-m', 'board');
    git(checkout, 'push', '--quiet', 'origin', 'main');
    const worktree = join(temporaryFolder('board-program-worktrees-'), 'card');
    git(checkout, 'worktree', 'add', '--quiet', '-b', 'card', worktree);
    vi.spyOn(process, 'cwd').mockReturnValue(worktree);
    const stdout = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
    vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    expect(await runBoardProgram(['move', 'card', 'Doing'])).toBe(0);
    expect(String(stdout.mock.calls.at(-1)?.[0])).toBe('the card  →  Doing\n');
    const onOrigin = boardOn(bare);
    expect(onOrigin?.columns.find((column) => column.name === 'Doing')?.cards.map((card) => card.id)).toEqual(['card']);
    expect(git(worktree, 'status', '--porcelain')).toBe('');
    expect(git(worktree, 'log', '-1', '--format=%s')).toBe('board');
  });

  // The instruction is on the checkout's board alone: the worktree's is its branch's, and may be older.
  it('asks the app, about the checkout\'s board, for a move from a worktree into a column with an instruction', async () => {
    // Git's own name for it: a Windows temporary folder can be a short one (`RUNNER~1`), which git spells out.
    const checkout = join(realpathSync.native(temporaryFolder('board-program-')), 'api');
    mkdirSync(checkout);
    git(checkout, 'init', '--quiet');
    const board = addCard(formerBoard(), { column: 1, card: 0 }, 'card', 'the card').board;
    writeBoard(checkout, { columns: [...board.columns, newColumn('QA', [])] });
    git(checkout, 'add', '-A');
    git(checkout, 'commit', '--quiet', '-m', 'board');
    const worktree = join(`${checkout}.worktrees`, 'card');
    git(checkout, 'worktree', 'add', '--quiet', '-b', 'card', worktree);
    writeBoard(checkout, { columns: [...board.columns, newColumn('QA', [], { type: 'in progress', instruction: '/qa' })] });
    vi.spyOn(process, 'cwd').mockReturnValue(worktree);
    expect(await runBoardProgram(['move', 'card', 'QA'])).toBe(0);
    expect(askRunningApp).toHaveBeenCalledExactlyOnceWith([BOARD_REQUEST, 'move', realPath(checkout), 'card', 'QA']);
  });

  // The prompt of a card's next run is made from the checkout's board.
  it('puts a comment from a worktree on origin and once in a checkout it cannot move, and leaves its column to origin', async () => {
    const bare = remote();
    const checkout = join(realpathSync.native(temporaryFolder('board-program-')), 'api');
    git(bare, 'clone', '--quiet', bare, checkout);
    git(checkout, 'checkout', '--quiet', '-B', 'main');
    seedBoardDirectory(checkout);
    writeBoard(checkout, addCard(formerBoard(), { column: 1, card: 0 }, 'card', 'the card').board);
    writeFileSync(join(checkout, 'code.txt'), 'one\n');
    git(checkout, 'add', '-A');
    git(checkout, 'commit', '--quiet', '-m', 'board');
    git(checkout, 'push', '--quiet', 'origin', 'main');
    const worktree = join(`${checkout}.worktrees`, 'card');
    git(checkout, 'worktree', 'add', '--quiet', '-b', 'card', worktree);
    writeFileSync(join(checkout, 'code.txt'), 'two\n');
    vi.spyOn(process, 'cwd').mockReturnValue(worktree);
    const stdout = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
    vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    const commentsOn = (board: Board | null, id: string) => board?.columns.flatMap((column) => column.cards).find((card) => card.id === id)?.comments?.map((comment) => comment.body);
    expect(await runBoardProgram(['comment', 'card', 'hello'])).toBe(0);
    expect(commentsOn(readBoard(checkout, false).board, 'card')).toEqual(['hello']);
    await syncBoard(checkout);
    expect(commentsOn(boardOn(bare), 'card')).toEqual(['hello']);
    expect(git(worktree, 'status', '--porcelain')).toBe('');
    // The checkout holds a move of its own that is older than origin's, and must not win over it.
    vi.spyOn(process, 'cwd').mockReturnValue(checkout);
    expect(await runBoardProgram(['move', 'card', 'Doing'])).toBe(0);
    vi.spyOn(process, 'cwd').mockReturnValue(worktree);
    expect(await runBoardProgram(['move', 'card', 'Backlog'])).toBe(0);
    expect(await runBoardProgram(['comment', 'card', 'moved'])).toBe(0);
    await syncBoard(checkout);
    expect(boardOn(bare)?.columns.find((column) => column.name === 'Backlog')?.cards.map((card) => card.id)).toEqual(['card']);
    expect(commentsOn(boardOn(bare), 'card')).toEqual(['hello', 'moved']);
    expect(await runBoardProgram(['add', 'another'])).toBe(0);
    const id = /[0-9a-f-]{36}/.exec(String(stdout.mock.calls.at(-1)?.[0]))?.[0] ?? '';
    expect(await runBoardProgram(['comment', id, 'found'])).toBe(0);
    expect(commentsOn(boardOn(bare), id)).toEqual(['found']);
  });

  // A checkout with code changes is left where it is, so the comment is written there too. The same
  // comment, timestamp and all: one written again would go up as a second on the next sync.
  it('writes the same change into a checkout it cannot move, and the next sync adds nothing', async () => {
    const bare = remote();
    const checkout = clone(bare, false);
    git(checkout, 'checkout', '--quiet', 'main');
    writeBoard(checkout, addCard(formerBoard(), { column: 1, card: 0 }, 'card', 'the card').board);
    writeFileSync(join(checkout, 'code.txt'), 'one\n');
    git(checkout, 'add', '-A');
    git(checkout, 'commit', '--quiet', '-m', 'board');
    git(checkout, 'push', '--quiet', 'origin', 'main');
    writeFileSync(join(checkout, 'code.txt'), 'two\n');
    vi.spyOn(process, 'cwd').mockReturnValue(checkout);
    vi.spyOn(process.stdout, 'write').mockReturnValue(true);
    vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    expect(await runBoardProgram(['comment', 'card', 'hello'])).toBe(0);
    await syncBoard(checkout);
    const card = boardOn(bare)?.columns.flatMap((column) => column.cards).find((entry) => entry.id === 'card');
    expect(card?.comments?.map((comment) => comment.body)).toEqual(['hello']);
  });

  // A worktree's board is its branch's: a card file written there would be committed with the work and
  // merged onto main with a stale column, so a change origin could not take is refused, not written.
  it('refuses a change in a worktree when origin cannot be reached, and leaves its board alone', async () => {
    const bare = remote();
    const checkout = clone(bare, false);
    git(checkout, 'checkout', '--quiet', 'main');
    seedBoardDirectory(checkout);
    writeBoard(checkout, addCard(formerBoard(), { column: 1, card: 0 }, 'card', 'the card').board);
    git(checkout, 'add', '-A');
    git(checkout, 'commit', '--quiet', '-m', 'board');
    git(checkout, 'push', '--quiet', 'origin', 'main');
    const worktree = join(temporaryFolder('board-program-worktrees-'), 'card');
    git(checkout, 'worktree', 'add', '--quiet', '-b', 'card', worktree);
    git(checkout, 'remote', 'set-url', 'origin', join(temporaryFolder('board-program-gone-'), 'missing.git'));
    vi.spyOn(process, 'cwd').mockReturnValue(worktree);
    const stdout = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
    const stderr = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    expect(await runBoardProgram(['comment', 'card', 'hello'])).toBe(1);
    expect(String(stderr.mock.calls.at(-1)?.[0])).toMatch(/^board not changed: cannot fetch origin\/main/);
    expect(git(worktree, 'status', '--porcelain')).toBe('');
    expect(await runBoardProgram(['show', 'card'])).toBe(0);
    expect(String(stdout.mock.calls.at(-1)?.[0])).toContain('the card');
  });

  // The docs a read writes ride the branch as a card file does, so a worktree whose rewrite origin
  // cannot take gets them put back, and the read and the usage are still answered.
  it('puts back the docs a read wrote in a worktree when origin cannot be reached', async () => {
    const bare = remote();
    const checkout = clone(bare, false);
    git(checkout, 'checkout', '--quiet', 'main');
    writeBoard(checkout, addCard(formerBoard(), { column: 1, card: 0 }, 'card', 'the card').board);
    git(checkout, 'add', '-A');
    git(checkout, 'commit', '--quiet', '-m', 'board');
    git(checkout, 'push', '--quiet', 'origin', 'main');
    const worktree = join(temporaryFolder('board-program-worktrees-'), 'card');
    git(checkout, 'worktree', 'add', '--quiet', '-b', 'card', worktree);
    git(checkout, 'remote', 'set-url', 'origin', join(temporaryFolder('board-program-gone-'), 'missing.git'));
    vi.spyOn(process, 'cwd').mockReturnValue(worktree);
    const stdout = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
    vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    expect(await runBoardProgram(['show', 'card'])).toBe(0);
    expect(String(stdout.mock.calls.at(-1)?.[0])).toContain('the card');
    expect(git(worktree, 'status', '--porcelain')).toBe('');
    await runBoardProgram([]);
    expect(git(worktree, 'status', '--porcelain')).toBe('');
  });

  // The usage changes no card, but the read rewrote a stale doc: the sync commits it, so the checkout
  // is clean rather than holding a modified file nothing will ever commit.
  it('commits the doc the usage read rewrote, and leaves the checkout clean', async () => {
    const bare = remote();
    const checkout = clone(bare, false);
    git(checkout, 'checkout', '--quiet', 'main');
    seedBoardDirectory(checkout);
    writeBoard(checkout, addCard(formerBoard(), { column: 1, card: 0 }, 'card', 'the card').board);
    writeFileSync(join(checkout, '.dashboard', 'CLAUDE.md'), 'Edit board.json directly.\n');
    git(checkout, 'add', '-A');
    git(checkout, 'commit', '--quiet', '-m', 'old docs');
    git(checkout, 'push', '--quiet', 'origin', 'main');
    vi.spyOn(process, 'cwd').mockReturnValue(checkout);
    vi.spyOn(process.stdout, 'write').mockReturnValue(true);
    vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    await runBoardProgram([]);
    expect(git(bare, 'show', 'main:.dashboard/CLAUDE.md')).toBe(EXPLANATION_FOR_AGENTS.trimEnd());
    expect(git(checkout, 'status', '--porcelain')).toBe('');
  });

  // A checkout keeps the docs a read rewrote when origin cannot take them, so the read warns that
  // they are not on origin rather than leaving a changed file nothing says anything about.
  it('warns of the docs a read rewrote in a checkout when origin cannot be reached', async () => {
    const bare = remote();
    const checkout = clone(bare, false);
    git(checkout, 'checkout', '--quiet', 'main');
    seedBoardDirectory(checkout);
    writeBoard(checkout, addCard(formerBoard(), { column: 1, card: 0 }, 'card', 'the card').board);
    writeFileSync(join(checkout, '.dashboard', 'CLAUDE.md'), 'Edit board.json directly.\n');
    git(checkout, 'add', '-A');
    git(checkout, 'commit', '--quiet', '-m', 'old docs');
    git(checkout, 'push', '--quiet', 'origin', 'main');
    git(checkout, 'remote', 'set-url', 'origin', join(temporaryFolder('board-program-gone-'), 'missing.git'));
    vi.spyOn(process, 'cwd').mockReturnValue(checkout);
    vi.spyOn(process.stdout, 'write').mockReturnValue(true);
    const stderr = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    expect(await runBoardProgram(['list'])).toBe(0);
    expect(String(stderr.mock.calls.at(-1)?.[0])).toContain('not on origin');
  });

  // A sync that throws for a reason nobody planned for is one more way of not reaching origin: the
  // change is written here, with the warning, rather than refused.
  it('writes the change here when the sync throws, and warns', async () => {
    const bare = remote();
    const checkout = clone(bare, false);
    git(checkout, 'checkout', '--quiet', 'main');
    writeBoard(checkout, addCard(formerBoard(), { column: 1, card: 0 }, 'card', 'the card').board);
    git(checkout, 'add', '-A');
    git(checkout, 'commit', '--quiet', '-m', 'board');
    git(checkout, 'push', '--quiet', 'origin', 'main');
    // The sync's scratch folder goes under the temp folder; one that does not exist makes mkdtempSync
    // throw. TMPDIR is what os.tmpdir() reads off Windows, TEMP and TMP what it reads on it.
    const missing = join(temporaryFolder('board-program-missing-'), 'missing');
    for (const name of ['TMPDIR', 'TEMP', 'TMP']) vi.stubEnv(name, missing);
    vi.spyOn(process, 'cwd').mockReturnValue(checkout);
    vi.spyOn(process.stdout, 'write').mockReturnValue(true);
    const stderr = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    expect(await runBoardProgram(['comment', 'card', 'hello'])).toBe(0);
    expect(String(stderr.mock.calls.at(-1)?.[0])).toContain('not on origin');
    const card = readBoard(checkout, false).board.columns.flatMap((column) => column.cards).find((entry) => entry.id === 'card');
    expect(card?.comments?.map((comment) => comment.body)).toEqual(['hello']);
    // A read, a refusal and a help line write nothing here, so they warn of nothing.
    stderr.mockClear();
    expect(await runBoardProgram(['show', 'card'])).toBe(0);
    expect(await runBoardProgram(['add', '--help'])).toBe(0);
    expect(await runBoardProgram(['move', 'card', 'Nowhere'])).toBe(1);
    expect(stderr.mock.calls.map((call) => String(call[0]))).toEqual([expect.stringMatching(/^no column called Nowhere/)]);
  });
});

describe('the file DASHBOARD_BOARD names', () => {
  it('is refused with the board turned off, but for the guard every session runs', async () => {
    vi.stubEnv(FEATURES_VARIABLE, JSON.stringify({ board: false }));
    vi.stubEnv('DASHBOARD_PANE_PROJECT', '/work/api');
    const stderr = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    expect(await runBoardFile(['list'])).toBe(1);
    expect(stderr).toHaveBeenLastCalledWith('the board is turned off for this project\n');
    expect(await runBoardFile(['guard'])).toBe(0);
    expect(runGuardProgram).toHaveBeenCalledOnce();
  });

  it('answers as the board command does with the board on', async () => {
    vi.stubEnv(FEATURES_VARIABLE, '{}');
    const project = temporaryFolder('board-file-');
    vi.stubEnv('DASHBOARD_PANE_PROJECT', project);
    mkdirSync(join(project, '.dashboard'));
    vi.spyOn(process, 'cwd').mockReturnValue(project);
    const stdout = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
    expect(await runBoardFile(['add', '--help'])).toBe(0);
    expect(stdout).toHaveBeenCalled();
  });
});
