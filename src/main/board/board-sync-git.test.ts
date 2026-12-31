import { chmodSync, cpSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setImmediate as nextTurn } from 'node:timers/promises';
import { describe, expect, it, vi } from 'vitest';
import { cardById, deleteCard, selectionOf, type Board } from '../../shared/board/board';
import { formerBoard } from '../../shared/board/test-board';
import { runBoardCommand } from './board-cli';
import { COLUMN_SETTINGS_FILE } from '../../shared/board/column-type';
import { COLUMNS_FILE } from './column-files';
import { BOARD_FOLDER_PATH, EXPLANATION_FOR_AGENTS, boardTexts, openBoard, peekBoard, writeBoard } from './board-store';
import { syncBoard, updateCheckout, type BoardEdit } from './board-sync-git';
import { git as appGit } from '../app/git';
import { cardFromFile, cardToMarkdown } from './card-file.mjs';
import { boardOn, dropsFirstConnection, git, remote, useGitTestEnvironment } from './create-task-git-fixture';
import { temporaryFolder } from '../testing/temporary-folder';
import { stampedChanges } from '../../shared/board/stamped-changes';
import { posixCommandsOnly } from '../testing/windows-skips';

// Real git, against a bare repository in a temporary folder standing in for origin: what the sync
// promises is about git — what lands on origin's main, what the checkout is left at, and that a
// worktree's branch carries nothing — so nothing short of git can check it. No test reaches any other
// remote.

// The real module, with its calls counted.
vi.mock('./card-file.mjs', { spy: true });
// The real ones too: updateCheckout waits only on these two, so a save can be put in at each wait.
vi.mock('../app/git', { spy: true });
vi.mock('node:timers/promises', { spy: true });

useGitTestEnvironment();

function command(...words: string[]): BoardEdit {
  return (board) => {
    const result = runBoardCommand(board, words, () => 'added');
    if (!result.ok) throw new Error(result.message);
    return result.board ?? board;
  };
}

// The column each card is in, by id.
function columns(board: Board | null): Record<string, string> {
  return Object.fromEntries((board?.columns ?? []).flatMap((column) => column.cards.map((card) => [card.id, column.name])));
}

function seeded(): Board {
  let board = formerBoard();
  for (const id of ['a', 'b']) {
    const added = runBoardCommand(board, ['add', `card ${id}`, '--column', 'Todo'], () => id);
    if (!added.ok || added.board === null) throw new Error('seed failed');
    board = added.board;
  }
  return board;
}

// origin with a board of two cards in Todo on main, and a clone of it standing on main.
function project(): { bare: string; checkout: string } {
  const bare = remote();
  const checkout = cloneOf(bare, false);
  writeBoard(checkout, seeded());
  writeFileSync(join(checkout, 'code.txt'), 'one\n');
  git(checkout, 'add', '-A');
  git(checkout, 'commit', '--quiet', '-m', 'start');
  git(checkout, 'push', '--quiet', 'origin', 'HEAD:main');
  git(checkout, 'remote', 'set-head', 'origin', 'main');
  return { bare, checkout };
}

function cloneOf(bare: string, onMain = true): string {
  const checkout = temporaryFolder('board-sync-checkout-');
  git(checkout, 'clone', '--quiet', bare, '.');
  if (onMain) git(checkout, 'remote', 'set-head', 'origin', 'main');
  else git(checkout, 'checkout', '--quiet', '-b', 'main');
  return checkout;
}

// Another writer: a clone that makes the edit and pushes it to main.
function pushFromElsewhere(bare: string, edit: BoardEdit, files: Record<string, string> = {}): void {
  const other = cloneOf(bare);
  for (const [name, text] of Object.entries(files)) writeFileSync(join(other, name), text);
  writeBoard(other, edit(peekBoard(other) ?? formerBoard()));
  git(other, 'add', '-A');
  git(other, 'commit', '--quiet', '-m', 'elsewhere');
  git(other, 'push', '--quiet', 'origin', 'HEAD:main');
}

function clean(checkout: string): boolean {
  return git(checkout, 'status', '--porcelain') === '';
}

describe('syncBoard', () => {
  it('commits the edit to origin and leaves the checkout on it, clean', async () => {
    const { bare, checkout } = project();
    const outcome = await syncBoard(checkout, command('move', 'a', 'Doing'));
    expect(outcome).toMatchObject({ synced: true, checkout: 'current' });
    expect(columns(boardOn(bare))).toEqual({ a: 'Doing', b: 'Todo' });
    expect(git(checkout, 'rev-parse', 'HEAD')).toBe(git(bare, 'rev-parse', 'main'));
    expect(clean(checkout)).toBe(true);
    expect(git(bare, 'log', '-1', '--format=%s', 'main')).toBe('board: "card a" Todo → Doing');
  });

  it('parses, writes out and pushes only the card commented on', async () => {
    const { bare, checkout } = project();
    peekBoard(checkout);
    const before = git(bare, 'rev-parse', 'main');
    vi.mocked(cardFromFile).mockClear();
    vi.mocked(cardToMarkdown).mockClear();

    expect(await syncBoard(checkout, command('comment', 'a', 'tests pass'))).toMatchObject({ synced: true });

    // Before boardOn below, which parses cards too.
    const parsed = new Set(vi.mocked(cardFromFile).mock.calls.map(([path]) => path));
    expect([...parsed]).toEqual(['cards/a-card-a.md']);
    const written = new Set(vi.mocked(cardToMarkdown).mock.calls.map(([card]) => card.id));
    expect([...written]).toEqual(['a']);
    const file = `${BOARD_FOLDER_PATH}/cards/a-card-a.md`;
    expect(git(bare, 'diff', '--name-only', before, 'main')).toBe(file);
    const card = cardById(boardOn(bare)!, 'a')!;
    expect(card.comments?.map((comment) => comment.body)).toEqual(['tests pass']);
    expect(git(bare, 'show', `main:${file}`)).toBe(cardToMarkdown({ ...card, column: 'Todo', order: 0 }).trimEnd());
  });

  // A project that commits its .dashboard docs, seeded by an older app: the read rewrites them, and
  // the sync puts the rewrite on origin's main so the checkout is clean again.
  it('commits the rewritten .dashboard docs to origin and leaves the checkout clean', async () => {
    const { bare, checkout } = project();
    writeFileSync(join(checkout, '.dashboard', 'CLAUDE.md'), 'Edit board.json directly.\n');
    git(checkout, 'add', '-A');
    git(checkout, 'commit', '--quiet', '-m', 'old docs');
    git(checkout, 'push', '--quiet', 'origin', 'HEAD:main');
    expect(openBoard(checkout).reseeded).toBe(true);
    expect(clean(checkout)).toBe(false);
    const outcome = await syncBoard(checkout);
    expect(outcome).toMatchObject({ synced: true, checkout: 'current' });
    expect(git(bare, 'show', 'main:.dashboard/CLAUDE.md')).toBe(EXPLANATION_FOR_AGENTS.trimEnd());
    // README.md was never committed here, so the sync leaves it out.
    expect(git(bare, 'ls-tree', '--name-only', 'main', '.dashboard/')).not.toContain('README.md');
    expect(git(bare, 'log', '-1', '--format=%s', 'main')).toBe('board: rewrite the .dashboard docs to the current text');
    expect(git(checkout, 'rev-parse', 'HEAD')).toBe(git(bare, 'rev-parse', 'main'));
    expect(git(checkout, 'status', '--porcelain')).toBe('?? .dashboard/README.md');
  });

  // An edit to a file at the app's version is someone's, and a fast-forward that brings the checkout
  // up to origin carries it through rather than putting the file back to HEAD.
  it('keeps an edit to a current .dashboard doc in a checkout it brings up', async () => {
    const { bare, checkout } = project();
    const agents = join(checkout, '.dashboard', 'CLAUDE.md');
    writeFileSync(agents, EXPLANATION_FOR_AGENTS);
    git(checkout, 'add', '-A');
    git(checkout, 'commit', '--quiet', '-m', 'docs');
    git(checkout, 'push', '--quiet', 'origin', 'HEAD:main');
    pushFromElsewhere(bare, command('move', 'b', 'Done'));
    const edited = `${EXPLANATION_FOR_AGENTS}One more line for agents.\n`;
    writeFileSync(agents, edited);
    const outcome = await syncBoard(checkout, command('move', 'a', 'Doing'));
    expect(outcome).toMatchObject({ synced: true, checkout: 'current' });
    expect(git(checkout, 'rev-parse', 'HEAD')).toBe(git(bare, 'rev-parse', 'main'));
    expect(readFileSync(agents, 'utf8')).toBe(edited);
  });

  // insta-experiences-mr174: a read in a card's worktree rewrote the doc, and the worker's merge of
  // main refused over it. Off the default branch a stale doc is left as its branch has it.
  it('leaves a stale .dashboard doc alone in a worktree on a feature branch', () => {
    const { checkout } = project();
    writeFileSync(join(checkout, '.dashboard', 'CLAUDE.md'), 'Edit board.json directly.\n');
    writeFileSync(join(checkout, '.dashboard', 'README.md'), 'The board.\n');
    git(checkout, 'add', '-A');
    git(checkout, 'commit', '--quiet', '-m', 'old docs');
    git(checkout, 'push', '--quiet', 'origin', 'HEAD:main');
    git(checkout, 'remote', 'set-head', 'origin', 'main');
    const worktree = join(temporaryFolder('board-sync-worktrees-'), 'card');
    git(checkout, 'worktree', 'add', '--quiet', '-b', 'feature', worktree);
    expect(openBoard(worktree).reseeded).toBe(false);
    expect(clean(worktree)).toBe(true);
    expect(openBoard(checkout).reseeded).toBe(true);
  });

  // The kamandsystem loss: a checkout many commits behind, a `board move` there, and every card the
  // stale copy held written back over origin's.
  it('puts only the edit onto origin from a checkout that is behind, and brings the checkout up', async () => {
    const { bare, checkout } = project();
    pushFromElsewhere(bare, command('move', 'b', 'Done'));
    pushFromElsewhere(bare, command('set', 'b', '--pull-request', '19'));
    const outcome = await syncBoard(checkout, command('move', 'a', 'Doing'));
    expect(outcome).toMatchObject({ synced: true, checkout: 'current' });
    expect(columns(boardOn(bare))).toEqual({ a: 'Doing', b: 'Done' });
    expect(boardOn(bare)?.columns.flatMap((column) => column.cards).find((card) => card.id === 'b')?.pullRequest).toBe(19);
    expect(columns(peekBoard(checkout))).toEqual({ a: 'Doing', b: 'Done' });
    expect(clean(checkout)).toBe(true);
  });

  it('publishes what the app wrote to the checkout and catches it up with origin', async () => {
    const { bare, checkout } = project();
    pushFromElsewhere(bare, command('move', 'b', 'Done'));
    writeBoard(checkout, command('comment', 'a', 'written on the screen')(peekBoard(checkout)!));
    await syncBoard(checkout);
    const card = boardOn(bare)?.columns.flatMap((column) => column.cards).find((entry) => entry.id === 'a');
    expect(card?.comments?.map((comment) => comment.body)).toEqual(['written on the screen']);
    expect(columns(peekBoard(checkout))).toEqual({ a: 'Todo', b: 'Done' });
    expect(clean(checkout)).toBe(true);
    // A second sync has nothing new to say: the comment is not added twice.
    const commits = git(bare, 'rev-list', '--count', 'main');
    await syncBoard(checkout);
    expect(git(bare, 'rev-list', '--count', 'main')).toBe(commits);
  });

  it('writes main from a worktree and leaves the worktree and its branch alone', async () => {
    const { bare, checkout } = project();
    const worktree = join(temporaryFolder('board-sync-worktrees-'), 'card');
    git(checkout, 'worktree', 'add', '--quiet', '-b', 'feature', worktree);
    const branchTip = git(worktree, 'rev-parse', 'HEAD');
    const outcome = await syncBoard(worktree, command('move', 'a', 'Review'));
    expect(outcome).toMatchObject({ synced: true, checkout: 'elsewhere' });
    expect(columns(boardOn(bare))).toEqual({ a: 'Review', b: 'Todo' });
    expect(git(worktree, 'rev-parse', 'HEAD')).toBe(branchTip);
    expect(clean(worktree)).toBe(true);
    expect(columns(peekBoard(worktree))).toEqual({ a: 'Todo', b: 'Todo' });
    // The project's checkout, which is what the app shows, is brought up to it.
    expect(columns(peekBoard(checkout))).toEqual({ a: 'Review', b: 'Todo' });
    expect(clean(checkout)).toBe(true);
  });

  it('fetches and tries again when someone pushed between the fetch and the push', async () => {
    const { bare, checkout } = project();
    let tries = 0;
    const outcome = await syncBoard(checkout, (board) => {
      tries += 1;
      if (tries === 1) pushFromElsewhere(bare, command('move', 'b', 'Done'));
      return command('move', 'a', 'Doing')(board);
    });
    expect(outcome).toMatchObject({ synced: true });
    expect(tries).toBe(2);
    expect(columns(boardOn(bare))).toEqual({ a: 'Doing', b: 'Done' });
  });

  posixCommandsOnly('fetches again when the connection dropped on the fetch', async () => {
    const { bare, checkout } = project();
    dropsFirstConnection(checkout, 'upload-pack');
    expect(await syncBoard(checkout, command('move', 'a', 'Doing'))).toMatchObject({ synced: true });
    expect(columns(boardOn(bare))).toEqual({ a: 'Doing', b: 'Todo' });
  });

  posixCommandsOnly('does not make the edit twice when the connection dropped after the push landed', async () => {
    const { bare, checkout } = project();
    dropsFirstConnection(checkout, 'receive-pack');
    expect(await syncBoard(checkout, command('comment', 'a', 'tests pass'))).toMatchObject({ synced: true });
    const card = boardOn(bare)?.columns.flatMap((column) => column.cards).find((each) => each.id === 'a');
    expect(card?.comments?.map((comment) => comment.body)).toEqual(['tests pass']);
  });

  it('leaves a checkout with work outside .dashboard where it is, and still writes origin', async () => {
    const { bare, checkout } = project();
    pushFromElsewhere(bare, command('move', 'b', 'Done'));
    writeFileSync(join(checkout, 'code.txt'), 'two\n');
    const head = git(checkout, 'rev-parse', 'HEAD');
    const outcome = await syncBoard(checkout, command('move', 'a', 'Doing'));
    expect(outcome).toMatchObject({ synced: true, checkout: 'stale' });
    expect(columns(boardOn(bare))).toEqual({ a: 'Doing', b: 'Done' });
    expect(git(checkout, 'rev-parse', 'HEAD')).toBe(head);
  });

  // The checkout's HEAD stays where it was for as long as the change does, so an edit is measured from
  // the board the checkout last published, not from HEAD.
  describe('in a checkout with work outside .dashboard', () => {
    function stale(): { bare: string; checkout: string } {
      const made = project();
      writeFileSync(join(made.checkout, 'code.txt'), 'two\n');
      return made;
    }

    // What a save from the screen does: the checkout's board written, then synced.
    async function save(checkout: string, edit: BoardEdit): Promise<void> {
      writeBoard(checkout, edit(peekBoard(checkout)!));
      expect(await syncBoard(checkout)).toMatchObject({ synced: true, checkout: 'stale' });
    }

    it('puts a card moved out of a column and back in that column on origin', async () => {
      const { bare, checkout } = stale();
      await save(checkout, command('move', 'a', 'Review'));
      await save(checkout, command('move', 'a', 'Todo'));
      expect(columns(boardOn(bare))).toEqual({ a: 'Todo', b: 'Todo' });
      expect(await syncBoard(checkout, command('move', 'b', 'Doing'))).toMatchObject({ checkout: 'stale' });
      expect(columns(peekBoard(checkout))).toEqual({ a: 'Todo', b: 'Doing' });
      expect(await syncBoard(checkout, command('move', 'b', 'Todo'))).toMatchObject({ checkout: 'stale' });
      await save(checkout, (board) => board);
      expect(columns(boardOn(bare))).toEqual({ a: 'Todo', b: 'Todo' });
      git(checkout, 'checkout', '--quiet', '--', 'code.txt');
      expect(await syncBoard(checkout)).toMatchObject({ checkout: 'current' });
      expect(columns(peekBoard(checkout))).toEqual({ a: 'Todo', b: 'Todo' });
      expect(clean(checkout)).toBe(true);
    });

    it('leaves a card a worktree moved on where it is when the checkout only comments on it', async () => {
      const { bare, checkout } = stale();
      const worktree = join(temporaryFolder('board-sync-worktrees-'), 'card');
      git(checkout, 'worktree', 'add', '--quiet', '-b', 'feature', worktree);
      await save(checkout, command('move', 'a', 'Doing'));
      await syncBoard(worktree, command('move', 'a', 'Review'));
      await syncBoard(checkout, command('comment', 'a', 'from the command'));
      await syncBoard(checkout);
      expect(columns(boardOn(bare))).toEqual({ a: 'Review', b: 'Todo' });
      await save(checkout, command('comment', 'a', 'from the screen'));
      expect(columns(boardOn(bare))).toEqual({ a: 'Review', b: 'Todo' });
      git(checkout, 'checkout', '--quiet', '--', 'code.txt');
      await syncBoard(checkout);
      await syncBoard(checkout);
      expect(columns(boardOn(bare))).toEqual({ a: 'Review', b: 'Todo' });
      expect(columns(peekBoard(checkout))).toEqual({ a: 'Review', b: 'Todo' });
      expect(clean(checkout)).toBe(true);
    });

    it('has a comment made by the command once, there and on origin, after another sync', async () => {
      const { bare, checkout } = stale();
      await syncBoard(checkout, command('comment', 'a', 'tests pass'));
      await save(checkout, (board) => board);
      for (const board of [peekBoard(checkout), boardOn(bare)]) {
        const card = board?.columns.flatMap((column) => column.cards).find((each) => each.id === 'a');
        expect(card?.comments?.map((comment) => comment.body)).toEqual(['tests pass']);
      }
    });

    // `u` puts the card back as it was, date and all, which is as HEAD has it.
    it('puts a move or a deletion undone on the screen back on origin', async () => {
      const { bare, checkout } = stale();
      const deletes: BoardEdit = (board) => deleteCard(board, selectionOf(board, 'a')!).board;
      for (const edit of [command('move', 'a', 'Review'), deletes]) {
        const before = peekBoard(checkout)!;
        await save(checkout, edit);
        await save(checkout, (board) => stampedChanges(board, before, new Date().toISOString()));
        expect(columns(boardOn(bare))).toEqual({ a: 'Todo', b: 'Todo' });
      }
    });

    // A commit of the code alone moves HEAD and leaves the board there as it was.
    it('still measures from the published board after a commit that leaves the board alone', async () => {
      const { bare, checkout } = stale();
      await save(checkout, command('move', 'a', 'Review'));
      git(checkout, 'commit', '--quiet', '-m', 'code', '--', 'code.txt');
      await save(checkout, command('move', 'a', 'Todo'));
      expect(columns(boardOn(bare))).toEqual({ a: 'Todo', b: 'Todo' });
    });

    // The added card taken away again reads as git's doing, and says nothing of the card beside it.
    it('leaves a card a worker moved on alone when another card is added and undone', async () => {
      const { bare, checkout } = stale();
      await save(checkout, command('move', 'a', 'Doing'));
      pushFromElsewhere(bare, command('move', 'a', 'Review'));
      await syncBoard(checkout, command('comment', 'a', 'here'));
      const before = peekBoard(checkout)!;
      await save(checkout, command('add', 'new card', '--column', 'Doing'));
      await save(checkout, () => before);
      expect(columns(boardOn(bare))).toMatchObject({ a: 'Review', b: 'Todo' });
    });

    // `git stash` or `git checkout .` there: the board goes back to HEAD's, and nobody moved a card.
    it('undoes nothing on origin when git puts the board files back', async () => {
      const { bare, checkout } = stale();
      await save(checkout, command('move', 'a', 'Review'));
      await save(checkout, command('add', 'new card', '--column', 'Doing'));
      git(checkout, 'stash', '--quiet', '--include-untracked');
      writeFileSync(join(checkout, 'code.txt'), 'three\n');
      await save(checkout, (board) => board);
      expect(columns(boardOn(bare))).toEqual({ a: 'Review', b: 'Todo', added: 'Doing' });
    });

    it('leaves a deleted card deleted on origin when git puts its file back', async () => {
      const { bare, checkout } = stale();
      await save(checkout, (board) => deleteCard(board, selectionOf(board, 'a')!).board);
      expect(columns(boardOn(bare))).toEqual({ b: 'Todo' });
      git(checkout, 'stash', '--quiet', '--include-untracked');
      writeFileSync(join(checkout, 'code.txt'), 'three\n');
      await save(checkout, (board) => board);
      expect(columns(boardOn(bare))).toEqual({ b: 'Todo' });
    });

    it('leaves an added column on origin when git puts the column list back', async () => {
      const { bare, checkout } = stale();
      const names = [...peekBoard(checkout)!.columns.map((column) => column.name), 'QA'];
      writeFileSync(join(checkout, BOARD_FOLDER_PATH, COLUMNS_FILE), JSON.stringify({ columns: names }));
      await save(checkout, (board) => board);
      pushFromElsewhere(bare, command('move', 'b', 'QA'));
      const published = boardOn(bare)!.columns;
      expect(published.map((column) => column.name)).toEqual(names);
      git(checkout, 'stash', '--quiet', '--include-untracked');
      writeFileSync(join(checkout, 'code.txt'), 'three\n');
      await save(checkout, (board) => board);
      expect(boardOn(bare)?.columns).toEqual(published);
    });
  });

  // kamandsystem's untracked .claude/ left every board write uncommitted there, and `git pull` refused.
  it('fast-forwards a checkout with an untracked file outside .dashboard and leaves no board file changed', async () => {
    const { bare, checkout } = project();
    pushFromElsewhere(bare, command('move', 'b', 'Done'));
    writeFileSync(join(checkout, 'scratch.txt'), 'mine\n');
    const outcome = await syncBoard(checkout, command('move', 'a', 'Doing'));
    expect(outcome).toMatchObject({ synced: true, checkout: 'current' });
    expect(git(checkout, 'rev-parse', 'HEAD')).toBe(git(bare, 'rev-parse', 'main'));
    expect(git(checkout, 'status', '--porcelain')).toBe('?? scratch.txt');
  });

  it('leaves a checkout where it is when the fast-forward would write over an untracked file', async () => {
    const { bare, checkout } = project();
    const other = cloneOf(bare);
    writeFileSync(join(other, 'scratch.txt'), 'theirs\n');
    git(other, 'add', '-A');
    git(other, 'commit', '--quiet', '-m', 'add scratch');
    git(other, 'push', '--quiet', 'origin', 'HEAD:main');
    writeFileSync(join(checkout, 'scratch.txt'), 'mine\n');
    const head = git(checkout, 'rev-parse', 'HEAD');
    const outcome = await syncBoard(checkout, command('move', 'a', 'Doing'));
    expect(outcome).toMatchObject({ synced: true, checkout: 'stale' });
    expect(git(checkout, 'rev-parse', 'HEAD')).toBe(head);
    expect(readFileSync(join(checkout, 'scratch.txt'), 'utf8')).toBe('mine\n');
    expect(columns(boardOn(bare))).toEqual({ a: 'Doing', b: 'Todo' });
  });

  // A card whose file does not parse is missing from the checkout's board, and publishing that board
  // would delete the card on main for everyone.
  it('publishes nothing from a checkout with a board file that does not parse, in place or set aside', async () => {
    const { bare, checkout } = project();
    writeFileSync(join(checkout, BOARD_FOLDER_PATH, 'cards', 'a-card-a.md'), '<<<<<<< HEAD\n---');
    const inPlace = await syncBoard(checkout);
    expect(!inPlace.synced && inPlace.reason).toMatch(/do not parse \(\.dashboard\/board\/cards\/a-card-a\.md\)/);
    openBoard(checkout);
    const setAside = await syncBoard(checkout);
    expect(!setAside.synced && setAside.reason).toMatch(/do not parse \(\.dashboard\/board\/cards\/a-card-a\.md\)/);
    expect(columns(boardOn(bare))).toEqual({ a: 'Todo', b: 'Todo' });
  });

  it('brings no second cancelled column when origin moved on before a misspelt type was mended', async () => {
    const { bare, checkout } = project();
    const names = ['Backlog', 'Todo', 'Ship', 'Doing', 'Review', 'Done', 'Dropped'];
    const writeDroppedType = (type: string): void => {
      const settings = { Done: { type: 'finished' }, Dropped: { type } };
      writeFileSync(join(checkout, BOARD_FOLDER_PATH, COLUMN_SETTINGS_FILE), JSON.stringify({ columns: settings }));
    };
    writeFileSync(join(checkout, BOARD_FOLDER_PATH, COLUMNS_FILE), JSON.stringify({ columns: names }));
    writeDroppedType('cancelled');
    git(checkout, 'commit', '--quiet', '-am', 'a cancelled column of its own name');
    git(checkout, 'push', '--quiet', 'origin', 'HEAD:main');
    writeDroppedType('canceled');
    expect(await syncBoard(checkout)).toMatchObject({ synced: true });
    writeDroppedType('cancelled');
    pushFromElsewhere(bare, command('move', 'b', 'Doing'));

    expect(await syncBoard(checkout)).toMatchObject({ synced: true });
    expect(columns(boardOn(bare))).toEqual({ a: 'Todo', b: 'Doing' });
    expect(boardOn(bare)?.columns.map((column) => column.name)).toEqual(names);
  });

  it('leaves a column taken out by hand out, though origin moved on with it', async () => {
    const { bare, checkout } = project();
    const names = ['Backlog', 'Todo', 'Doing', 'Done'];
    pushFromElsewhere(bare, command('move', 'b', 'Doing'));
    writeFileSync(join(checkout, BOARD_FOLDER_PATH, COLUMNS_FILE), JSON.stringify({ columns: names }));
    const settings = Object.fromEntries(formerBoard().columns.filter(({ name }) => names.includes(name)).map(({ name, type }) => [name, { type }]));
    writeFileSync(join(checkout, BOARD_FOLDER_PATH, COLUMN_SETTINGS_FILE), JSON.stringify({ columns: settings }));

    expect(await syncBoard(checkout)).toMatchObject({ synced: true });
    for (const board of [boardOn(bare), peekBoard(checkout)]) {
      expect(board?.columns.map((column) => column.name)).toEqual(names);
      expect(columns(board)).toEqual({ a: 'Todo', b: 'Doing' });
    }
  });

  // git-lfs installs a post-checkout hook that fails where git-lfs is not on PATH.
  it('runs none of the project\'s hooks', async () => {
    const { bare, checkout } = project();
    const hook = join(checkout, '.git', 'hooks', 'post-checkout');
    writeFileSync(hook, '#!/bin/sh\nexit 2\n');
    chmodSync(hook, 0o755);
    expect(await syncBoard(checkout, command('move', 'a', 'Doing'))).toMatchObject({ synced: true });
    expect(columns(boardOn(bare))).toEqual({ a: 'Doing', b: 'Todo' });
  });

  it('writes nothing and warns when origin cannot be reached', async () => {
    const { checkout } = project();
    git(checkout, 'remote', 'set-url', 'origin', join(temporaryFolder('board-sync-gone-'), 'missing.git'));
    const outcome = await syncBoard(checkout, command('move', 'a', 'Doing'));
    expect(outcome.synced).toBe(false);
    expect(!outcome.synced && outcome.reason).toMatch(/^cannot fetch origin\/main/);
  });

  it('stays quiet about a board git does not track', async () => {
    const checkout = temporaryFolder('board-sync-untracked-');
    git(checkout, 'init', '--quiet', '-b', 'main');
    writeBoard(checkout, seeded());
    expect(await syncBoard(checkout, command('move', 'a', 'Doing'))).toEqual({ synced: false, reason: null });
  });
});

describe('updateCheckout', () => {
  // A checkout behind origin, which moved b and commented on a. With `isBlocked`, a file of the
  // checkout's own is in the fast-forward's way.
  function behind(isBlocked: boolean): { checkout: string; target: string } {
    const { bare, checkout } = project();
    const theirs: BoardEdit = (board) => command('comment', 'a', 'theirs')(command('move', 'b', 'Done')(board));
    pushFromElsewhere(bare, theirs, isBlocked ? { 'scratch.txt': 'theirs\n' } : {});
    if (isBlocked) writeFileSync(join(checkout, 'scratch.txt'), 'mine\n');
    git(checkout, 'fetch', '--quiet', 'origin');
    return { checkout, target: git(checkout, 'rev-parse', 'origin/main') };
  }

  // Runs `save` at the given wait of `work`, counted from 0, and `next` at the one after. False when
  // `work` ended before it.
  async function savingAt(wait: number, save: () => void, work: () => Promise<unknown>, next?: () => void): Promise<boolean> {
    let waits = 0;
    const count = (): void => {
      if (waits === wait) save();
      if (waits === wait + 1) next?.();
      waits += 1;
    };
    const realGit = await vi.importActual<typeof import('../app/git')>('../app/git');
    const realTimers = await vi.importActual<typeof import('node:timers/promises')>('node:timers/promises');
    vi.mocked(appGit).mockImplementation((...words) => { count(); return realGit.git(...words); });
    vi.mocked(nextTurn).mockImplementation((value) => { count(); return realTimers.setImmediate(value); });
    try {
      await work();
    } finally {
      vi.mocked(appGit).mockReset();
      vi.mocked(nextTurn).mockReset();
    }
    return waits > wait;
  }

  // One save from the screen, and one of a file alone, as another process leaves it: this one's board
  // code has not seen that write.
  function saveBothWays(checkout: string): void {
    writeBoard(checkout, command('comment', 'a', 'mine')(peekBoard(checkout)!));
    const file = join(checkout, BOARD_FOLDER_PATH, 'cards', 'a-card-a.md');
    writeFileSync(file, readFileSync(file, 'utf8').replace('priority: medium', 'priority: high'));
  }

  // Runs `meddle` at each wait of bringing `behind` up to its target, one wait a run, with `next` at the
  // wait after it, and `check` at the end of each run. Built once and copied for each wait:
  // building it is most of the time this takes.
  async function atAnyWait(
    { checkout: original, target }: { checkout: string; target: string },
    meddle: (checkout: string) => void,
    check: (checkout: string, when: string) => void,
    next?: (checkout: string) => void,
  ): Promise<void> {
    let wait = 0;
    for (; ; wait += 1) {
      const checkout = temporaryFolder('board-sync-copy-');
      cpSync(original, checkout, { recursive: true });
      const published = peekBoard(checkout);
      const isReached = await savingAt(wait, () => meddle(checkout), async () => {
        await expect(updateCheckout(checkout, 'main', target, [], published), `at wait ${wait}`).resolves.toBeDefined();
      }, () => next?.(checkout));
      if (!isReached) break;
      check(checkout, `at wait ${wait}`);
    }
    expect(wait).toBeGreaterThan(5);
  }

  const outcomes = [
    { outcome: 'lands', isBlocked: false },
    { outcome: 'fails', isBlocked: true },
  ];

  it.each(outcomes)('keeps a save from the screen and one by another process, at any wait, when the fast-forward $outcome', async ({ isBlocked }) => {
    const made = behind(isBlocked);
    await atAnyWait(made, saveBothWays, (checkout, when) => {
      const board = peekBoard(checkout)!;
      const card = cardById(board, 'a')!;
      expect(card.priority, when).toBe('high');
      expect(card.comments?.map(({ body }) => body), when).toContain('mine');
      expect(columns(board), when).toEqual({ a: 'Todo', b: isBlocked ? 'Todo' : 'Done' });
      expect(git(checkout, 'rev-parse', 'HEAD') === made.target, when).toBe(!isBlocked);
    });
  });

  it.each(outcomes)('keeps a card file another process breaks, at any wait, when the fast-forward $outcome', async ({ isBlocked }) => {
    const broken = '<<<<<<< HEAD\n---';
    const cardFile = (checkout: string): string => join(checkout, BOARD_FOLDER_PATH, 'cards', 'a-card-a.md');
    await atAnyWait(behind(isBlocked), (checkout) => {
      writeFileSync(cardFile(checkout), broken);
      expect(peekBoard(checkout, true)).toBeNull();
    }, (checkout, when) => {
      expect(boardTexts(checkout).get(`${BOARD_FOLDER_PATH}/cards/a-card-a.md`), when).toBe(broken);
    });
  });

  // Left behind, the lock fails every git write after it. Let go, it fails one, and the writes that put
  // the board back go through.
  it.each([
    { lock: 'leaves a lock', isLetGo: false },
    { lock: 'lets its lock go at the next wait', isLetGo: true },
  ])('keeps the board another process brought to the target, at any wait, when it $lock', async ({ isLetGo }) => {
    const made = behind(false);
    const lockFile = (checkout: string): string => join(checkout, '.git', 'index.lock');
    await atAnyWait(made, (checkout) => {
      git(checkout, 'restore', `--source=${made.target}`, '--staged', '--worktree', '--', '.dashboard');
      git(checkout, 'merge', '--ff-only', '--quiet', made.target);
      writeFileSync(lockFile(checkout), '');
    }, (checkout, when) => {
      expect(git(checkout, 'rev-parse', 'HEAD'), when).toBe(made.target);
      expect(columns(peekBoard(checkout)), when).toEqual({ a: 'Todo', b: 'Done' });
    }, (checkout) => { if (isLetGo) rmSync(lockFile(checkout)); });
  });

  // Git's own stash would put conflict markers in a card both sides commented on.
  it('keeps both comments on a card where the user has merge.autoStash on, and leaves no scratch folder', async () => {
    const { checkout, target } = behind(false);
    git(checkout, 'config', 'merge.autoStash', 'true');
    const published = peekBoard(checkout);
    writeBoard(checkout, command('comment', 'a', 'mine')(peekBoard(checkout)!));

    expect(await updateCheckout(checkout, 'main', target, [], published)).toBe('fast-forward');
    const board = peekBoard(checkout, true);
    expect(board).not.toBeNull();
    expect(cardById(board!, 'a')?.comments?.map(({ body }) => body).sort()).toEqual(['mine', 'theirs']);
    expect(readdirSync(join(checkout, '.git')).filter((name) => name.startsWith('board-sync-'))).toEqual([]);
  });

  it('stays where it is when another process holds the index lock', async () => {
    const { checkout, target } = behind(false);
    const files = boardTexts(checkout);
    const head = git(checkout, 'rev-parse', 'HEAD');
    writeFileSync(join(checkout, '.git', 'index.lock'), '');

    expect(await updateCheckout(checkout, 'main', target, [], peekBoard(checkout))).toMatchObject({ stay: expect.stringContaining('the fast-forward failed') });
    expect(boardTexts(checkout)).toEqual(files);
    expect(git(checkout, 'rev-parse', 'HEAD')).toBe(head);
  });

  it('puts the board back as it was when the fast-forward fails', async () => {
    const { checkout, target } = behind(true);
    const published = peekBoard(checkout);
    writeBoard(checkout, command('comment', 'a', 'mine')(peekBoard(checkout)!));
    const files = boardTexts(checkout);
    const status = git(checkout, 'status', '--porcelain');

    expect(await updateCheckout(checkout, 'main', target, [], published)).toMatchObject({ stay: expect.stringContaining('the fast-forward failed') });
    expect(boardTexts(checkout)).toEqual(files);
    expect(git(checkout, 'status', '--porcelain')).toBe(status);
  });
});
