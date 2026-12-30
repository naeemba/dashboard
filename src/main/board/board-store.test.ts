import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { newColumn, type Board } from '../../shared/board/board';
import { boardWith, formerBoard } from '../../shared/board/test-board';

// Lets one test make the salvage rename fail the way a held-open file does on Windows; every other
// test renames for real.
const renames = vi.hoisted(() => ({ failure: undefined as Error | undefined }));
vi.mock('node:fs', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs')>();
  return {
    ...actual,
    renameSync: (...parameters: Parameters<typeof actual.renameSync>) => {
      if (renames.failure) throw renames.failure;
      return actual.renameSync(...parameters);
    },
  };
});

afterEach(() => { renames.failure = undefined; });

// Lets one test stand in a fake home directory without touching the real one, since Vitest cannot
// spy on a named ESM export directly.
let homedirOverride: string | undefined;
vi.mock('node:os', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:os')>();
  return { ...actual, homedir: () => homedirOverride ?? actual.homedir() };
});
import { DASHBOARD_FOLDER_NAME } from '../app/dashboard-folder';
import {
  BOARD_FILE_PATH,
  BOARD_FOLDER_PATH,
  EXPLANATION_FOR_AGENTS,
  EXPLANATION_FOR_PEOPLE,
  SEEDED_DOCS_VERSION,
  boardFoldersInUse,
  boardPath,
  boardsWhenChanged,
  isManagerHomeDirectory,
  openBoard,
  parseBoard,
  peekBoard,
  peekCard,
  projectRoot,
  readBoard,
  seedBoardDirectory,
  writeBoard,
} from './board-store';
import { MANAGER_PROJECT } from '../../shared/manager/manager';
import { temporaryFolder } from '../testing/temporary-folder';

// Runs a test with a fake home directory standing in for the real one, so nothing it writes lands in
// the .dashboard of whoever runs the tests.
function inFakeHome(test: (home: string) => void): void {
  const home = project();
  homedirOverride = home;
  try {
    test(home);
  } finally {
    homedirOverride = undefined;
  }
}

// realpath, because on macOS the temporary folder is reached through a symlink and projectRoot
// resolves it — a raw mkdtemp path would not compare equal to the answer.
function project(): string {
  return realpathSync(temporaryFolder('dashboard-board-'));
}

function writeRaw(projectPath: string, text: string): void {
  mkdirSync(join(projectPath, DASHBOARD_FOLDER_NAME), { recursive: true });
  writeFileSync(join(projectPath, DASHBOARD_FOLDER_NAME, 'board.json'), text);
}

const columnNames = (board: { columns: { name: string }[] }) => board.columns.map((column) => column.name);

describe('BOARD_FILE_PATH', () => {
  it('is the board, relative to the project', () => {
    expect(BOARD_FILE_PATH).toBe('.dashboard/board.json');
  });
});

describe('projectRoot', () => {
  it('walks up to the folder that holds the board', () => {
    const root = project();
    mkdirSync(join(root, DASHBOARD_FOLDER_NAME));
    const deep = join(root, 'src', 'views');
    mkdirSync(deep, { recursive: true });
    expect(projectRoot(deep)).toBe(root);
  });

  it('falls back to the repository when the project has no board yet', () => {
    const root = project();
    mkdirSync(join(root, '.git'));
    const deep = join(root, 'src');
    mkdirSync(deep);
    expect(projectRoot(deep)).toBe(root);
  });

  it('answers null when there is neither above it', () => {
    expect(projectRoot(project())).toBeNull();
  });

  // A project that does not commit .dashboard/ has no board in its worktrees: its workers read the
  // checkout's, where the app keeps their cards, not an empty one that answers `no card with id`.
  it('answers a linked worktree with no board of its own with its checkout', () => {
    const checkout = project();
    mkdirSync(join(checkout, '.git', 'worktrees', 'card'), { recursive: true });
    const worktree = project();
    writeFileSync(join(worktree, '.git'), `gitdir: ${join(checkout, '.git', 'worktrees', 'card')}\n`);
    const deep = join(worktree, 'src');
    mkdirSync(deep);
    expect(projectRoot(deep)).toBe(checkout);
    const moved = project();
    writeFileSync(join(moved, '.git'), `gitdir: ${join(moved, 'gone', '.git', 'worktrees', 'card')}\n`);
    expect(projectRoot(moved)).toBe(moved);
    mkdirSync(join(worktree, DASHBOARD_FOLDER_NAME));
    expect(projectRoot(deep)).toBe(worktree);
  });

  // The manager's own .dashboard (dashboard-folder.ts) sits directly in the home directory. Without
  // this boundary, a folder under $HOME that is neither a repository nor has a board of its own would
  // climb all the way there and be handed the manager's folder as if it were its project.
  it('never climbs into the home directory itself', () => {
    inFakeHome((home) => {
      mkdirSync(join(home, DASHBOARD_FOLDER_NAME));
      const deep = join(home, 'Downloads', 'stray');
      mkdirSync(deep, { recursive: true });
      expect(projectRoot(deep)).toBeNull();
    });
  });
});

describe('isManagerHomeDirectory', () => {
  it('is true for the home directory itself, resolved the same way projectRoot resolves it', () => {
    inFakeHome((home) => {
      expect(isManagerHomeDirectory(home)).toBe(true);
      expect(isManagerHomeDirectory(join(home, 'Downloads'))).toBe(false);
    });
  });
});

describe('parseBoard', () => {
  // Two parses of one file are the screen's board and the read a save replays onto: they have to agree.
  it('gives a card with no id, or a copied one, the same id on every parse of the same file', () => {
    const text = '{"columns":[{"name":"Todo","cards":[{"title":"hand"},{"id":"x","title":"x"},{"id":"x","title":"copy"}]}]}';
    const ids = () => parseBoard(text).columns.flatMap((column) => column.cards.map((card) => card.id));
    const first = ids();
    expect(ids()).toEqual(first);
    expect(new Set(first).size).toBe(3);
  });

  it('reads a well-formed board', () => {
    const board = parseBoard('{"columns":[{"name":"Later","cards":[{"id":"1","title":"a","notes":"n"}]}]}');
    expect(board.columns).toEqual([
      newColumn('Later', [{ id: '1', title: 'a', notes: 'n', priority: 'medium', parent: null }]),
    ]);
  });

  it('keeps a parent that names a card on the board', () => {
    const board = parseBoard('{"columns":[{"name":"Todo","cards":['
      + '{"id":"1","title":"a"},{"id":"2","title":"b","parent":"1"}]}]}');
    expect(board.columns[0].cards.map((card) => card.parent)).toEqual([null, '1']);
  });

  it('reads a comment trail, oldest first', () => {
    const board = parseBoard('{"columns":[{"name":"Todo","cards":[{"id":"1","title":"a","comments":['
      + '{"at":"2026-01-01T00:00:00.000Z","body":"first"},{"at":"2026-02-01T00:00:00.000Z","body":"second"}]}]}]}');
    expect(board.columns[0].cards[0].comments).toEqual([
      { at: '2026-01-01T00:00:00.000Z', body: 'first' },
      { at: '2026-02-01T00:00:00.000Z', body: 'second' },
    ]);
  });

  // A line someone wrote into the file by hand. Stamping it on read would have it claim the moment
  // the app first opened the board.
  it('keeps a comment written without a date', () => {
    const board = parseBoard('{"columns":[{"name":"Todo","cards":[{"id":"1","title":"a","comments":[{"body":"by hand"}]}]}]}');
    expect(board.columns[0].cards[0].comments).toEqual([{ body: 'by hand' }]);
  });

  it('drops a comment with nothing in it and keeps the rest', () => {
    const board = parseBoard('{"columns":[{"name":"Todo","cards":[{"id":"1","title":"a","comments":['
      + '{"body":"  "},{"at":"2026-01-01T00:00:00.000Z"},"not a comment",{"body":" kept "}]}]}]}');
    expect(board.columns[0].cards[0].comments).toEqual([{ body: 'kept' }]);
  });

  // A card that has never been commented on must be written back without the field, or every board
  // grows one the first time this version reads it.
  it('reads a card with no comments, and one whose comments are all rubbish, as having none', () => {
    const board = parseBoard('{"columns":[{"name":"Todo","cards":['
      + '{"id":"1","title":"a"},{"id":"2","title":"b","comments":[]},{"id":"3","title":"c","comments":"soon"}]}]}');
    expect(board.columns[0].cards.map((card) => card.comments)).toEqual([undefined, undefined, undefined]);
  });

  // A board written before subtasks existed. Every card is top-level, which is what it is.
  it('reads a card with no parent field as top-level', () => {
    const board = parseBoard('{"columns":[{"name":"Todo","cards":[{"id":"1","title":"a"}]}]}');
    expect(board.columns[0].cards[0].parent).toBe(null);
  });

  // The parent was deleted by hand, or the id was mistyped. Losing one relationship is the right
  // price; throwing would cost the whole board, which readBoard would then move aside.
  it('drops a parent that names no card', () => {
    const board = parseBoard('{"columns":[{"name":"Todo","cards":[{"id":"1","title":"a","parent":"nobody"}]}]}');
    expect(board.columns[0].cards[0].parent).toBe(null);
  });

  it('drops a parent that is not a string', () => {
    const board = parseBoard('{"columns":[{"name":"Todo","cards":[{"id":"1","title":"a","parent":7}]}]}');
    expect(board.columns[0].cards[0].parent).toBe(null);
  });

  it('refuses to let a card be its own parent', () => {
    const board = parseBoard('{"columns":[{"name":"Todo","cards":[{"id":"1","title":"a","parent":"1"}]}]}');
    expect(board.columns[0].cards[0].parent).toBe(null);
  });

  it('reads the branch, the pull request and the timestamps', () => {
    const board = parseBoard('{"columns":[{"name":"Todo","cards":[{"id":"1","title":"a",'
      + '"createdAt":"2026-01-01T00:00:00.000Z","updatedAt":"2026-03-01T00:00:00.000Z",'
      + '"branch":"fix-the-picker","pullRequest":14,"assignee":"naeemba","agent":" terminal 3 "}]}]}');
    expect(board.columns[0].cards[0]).toMatchObject({
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-03-01T00:00:00.000Z',
      branch: 'fix-the-picker',
      pullRequest: 14,
      assignee: 'naeemba',
      agent: 'terminal 3',
    });
  });

  // A board written before these fields existed. Filled in on read, every card would claim to have
  // been created the first time this version opened the file.
  it('leaves a card without them unknown rather than stamping it', () => {
    const card = parseBoard('{"columns":[{"name":"Todo","cards":[{"id":"1","title":"a"}]}]}').columns[0].cards[0];
    expect(card.createdAt).toBe(undefined);
    expect(card.updatedAt).toBe(undefined);
    expect(card.branch).toBe(undefined);
    expect(card.pullRequest).toBe(undefined);
    expect(card.assignee).toBe(undefined);
    expect(card.agent).toBe(undefined);
  });

  it('drops a pull request that is not a whole number above zero', () => {
    for (const written of ['"#14"', '0', '-3', '1.5', 'null']) {
      const board = parseBoard(`{"columns":[{"name":"Todo","cards":[{"id":"1","title":"a","pullRequest":${written}}]}]}`);
      expect(board.columns[0].cards[0].pullRequest).toBe(undefined);
    }
  });

  // An empty branch would otherwise draw an empty line under the card.
  it('reads a blank branch as no branch', () => {
    const board = parseBoard('{"columns":[{"name":"Todo","cards":[{"id":"1","title":"a","branch":"  "}]}]}');
    expect(board.columns[0].cards[0].branch).toBe(undefined);
  });

  // Without this, every card on this repo's own board grows four nulls it never had.
  it('writes nothing for the fields a card does not have', () => {
    const projectPath = project();
    writeBoard(projectPath, parseBoard('{"columns":[{"name":"Todo","cards":[{"id":"1","title":"a"}]}]}'));
    const written = readFileSync(join(projectPath, BOARD_FOLDER_PATH, 'cards', '1-a.md'), 'utf8');
    expect(written).not.toContain('createdAt');
    expect(written).not.toContain('pullRequest');
    expect(written).not.toContain('assignee');
  });

  // Without this, drawing the board or counting a card's children recurses until the stack runs out.
  it('breaks a ring of parents', () => {
    const board = parseBoard('{"columns":[{"name":"Todo","cards":['
      + '{"id":"1","title":"a","parent":"2"},{"id":"2","title":"b","parent":"3"},'
      + '{"id":"3","title":"c","parent":"1"}]}]}');
    expect(board.columns[0].cards.map((card) => card.parent)).toEqual([null, null, null]);
  });

  // readBoard turns each of these into the empty board and moves the file aside; parseBoard's job is
  // only to say "this is not a board", loudly enough that readBoard can tell it apart from no file.
  it('throws on anything that is not a board', () => {
    expect(() => parseBoard('not json at all')).toThrow();
    expect(() => parseBoard('[]')).toThrow();
    expect(() => parseBoard('{"columns":"nope"}')).toThrow();
    expect(() => parseBoard('{"columns":[]}')).toThrow();
  });

  // A blank title counts as no title: kept, it would be a card you cannot see but can still select.
  it('drops a column with no name and a card with no title', () => {
    const board = parseBoard('{"columns":[{"cards":[]},{"name":"Todo","cards":[{"id":"1"},{"id":"2","title":"  "},{"id":"3","title":"a"}]}]}');
    expect(columnNames(board)).toEqual(['Todo']);
    expect(board.columns[0].cards.map((card) => card.title)).toEqual(['a']);
  });

  it('fills in a missing cards array and missing notes', () => {
    const board = parseBoard('{"columns":[{"name":"Todo"},{"name":"Doing","cards":[{"id":"1","title":"a"}]}]}');
    expect(board.columns[0].cards).toEqual([]);
    expect(columnNames(board)).toEqual(['Todo', 'Doing']);
    expect(board.columns[1].cards[0].notes).toBe('');
  });

  // An agent writing a card by hand will forget the id, and losing the card would be worse than
  // giving it one.
  // A hand-edited file is the likely source of a priority that is not one, and losing the card over it
  // would be worse than losing the colour.
  it('reads a priority back, and falls to medium for one it does not know', () => {
    const stored = '{"columns":[{"name":"Todo","cards":['
      + '{"id":"1","title":"a","priority":"urgent"},'
      + '{"id":"2","title":"b","priority":"screaming"},'
      + '{"id":"3","title":"c"}]}]}';
    expect(parseBoard(stored).columns[0].cards.map((card) => card.priority))
      .toEqual(['urgent', 'medium', 'medium']);
  });

  it('gives a card without an id one of its own', () => {
    const board = parseBoard('{"columns":[{"name":"Todo","cards":[{"title":"a"}]}]}', () => 'generated');
    expect(board.columns[0].cards[0])
      .toEqual({ id: 'generated', title: 'a', notes: '', priority: 'medium', parent: null });
  });

  // Copying the block above is how a similar card gets hand-written, and that copies the id. Left
  // alone, `d` on either copy deletes both while the confirmation names one.
  it('gives the second card with a taken id a fresh one', () => {
    const board = parseBoard(
      '{"columns":[{"name":"Todo","cards":[{"id":"1","title":"a"}]},{"name":"Doing","cards":[{"id":"1","title":"b"}]}]}',
      () => 'generated',
    );
    expect(board.columns.flatMap((column) => column.cards).map((card) => card.id)).toEqual(['1', 'generated']);
  });

  // The generated id is a card id like any other, so the card further down that already carries it
  // has to be moved off it too. Otherwise splitting one pair just makes another.
  it('gives a fresh id that a later card already carries', () => {
    let issued = 0;
    const board = parseBoard(
      '{"columns":[{"name":"Todo","cards":[{"id":"1","title":"a"},{"id":"1","title":"b"},'
      + '{"id":"fresh-1","title":"c"}]}]}',
      () => `fresh-${++issued}`,
    );
    expect(board.columns[0].cards.map((card) => card.id)).toEqual(['1', 'fresh-1', 'fresh-2']);
  });

  // The first copy keeps the id, so a parent written against it still names a card on the board.
  it('leaves a parent pointing at the first copy alone', () => {
    const board = parseBoard(
      '{"columns":[{"name":"Todo","cards":[{"id":"1","title":"a"},{"id":"1","title":"b"},'
      + '{"id":"2","title":"c","parent":"1"}]}]}',
      () => 'generated',
    );
    expect(board.columns[0].cards.map((card) => card.parent)).toEqual([null, null, '1']);
  });
});

describe('peekBoard', () => {
  it('reads a board without making anything beside it', () => {
    const root = project();
    expect(peekBoard(root)).toBeNull();
    expect(existsSync(join(root, DASHBOARD_FOLDER_NAME))).toBe(false);
  });

  // readBoard moves a damaged file aside so the board screen can say so. A background look doing it
  // first would leave that screen opening empty with nothing said.
  it('leaves a damaged file where it is', () => {
    const root = project();
    mkdirSync(join(root, DASHBOARD_FOLDER_NAME));
    writeFileSync(boardPath(root), '{ not json');
    expect(peekBoard(root)).toBeNull();
    expect(readFileSync(boardPath(root), 'utf8')).toBe('{ not json');
    expect(existsSync(join(root, DASHBOARD_FOLDER_NAME, 'board.json.broken'))).toBe(false);
  });

  it('answers with the same board readBoard would', () => {
    const root = project();
    writeBoard(root, { columns: [newColumn('Todo', [])] });
    expect(peekBoard(root)).toEqual(readBoard(root).board);
  });
});

describe('peekCard', () => {
  it('answers the card from its own file, and null for one that is not there', () => {
    const root = project();
    writeBoard(root, boardWith('Todo', 'one', 'two'));
    expect(peekCard(root, 'two')).toMatchObject({ id: 'two', title: 'two' });
    expect(peekCard(root, 'three')).toBeNull();
  });

  it('answers the card from an old board.json', () => {
    const root = project();
    writeRaw(root, JSON.stringify(boardWith('Todo', 'one')));
    expect(peekCard(root, 'one')).toMatchObject({ id: 'one', title: 'one' });
    expect(peekCard(root, 'two')).toBeNull();
  });

  it('tells apart cards whose ids share the first eight characters', () => {
    const root = project();
    writeBoard(root, boardWith('Todo', 'abcdefgh-1', 'abcdefgh-2'));
    expect(['abcdefgh-1', 'abcdefgh-2', 'abcdefgh-3'].map((id) => peekCard(root, id)?.title)).toEqual(['abcdefgh-1', 'abcdefgh-2', undefined]);
  });

  it('answers a finished card from the archive', () => {
    const root = project();
    writeBoard(root, boardWith('Done', 'one'));
    expect(readdirSync(join(root, BOARD_FOLDER_PATH, 'archive'))).toHaveLength(1);
    expect(peekCard(root, 'one')).toMatchObject({ id: 'one', title: 'one' });
  });

  it('answers null for a card whose file does not parse, and leaves the file where it is', () => {
    const root = project();
    writeBoard(root, boardWith('Todo', 'one'));
    const cards = join(root, BOARD_FOLDER_PATH, 'cards');
    const [name] = readdirSync(cards);
    writeFileSync(join(cards, name), 'not a card');
    expect(peekCard(root, 'one')).toBeNull();
    expect(readdirSync(cards)).toEqual([name]);
    expect(readFileSync(join(cards, name), 'utf8')).toBe('not a card');
  });
});

describe('boardsWhenChanged', () => {
  afterEach(() => { vi.useRealTimers(); });

  // A project whose board was read once and is kept.
  function kept(board: Board): { root: string; boardOf: (projectPath: string) => Board | null } {
    const root = project();
    writeBoard(root, board);
    // Two writes can land in one tick of the file system's clock, so the first is dated back.
    const folder = join(root, BOARD_FOLDER_PATH);
    for (const path of readdirSync(folder, { recursive: true, encoding: 'utf8' })) utimesSync(join(folder, path), 0, 0);
    // A folder changed in the last two seconds is always read again.
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 10_000 });
    const { boardOf } = boardsWhenChanged();
    const first = boardOf(root);
    expect(first).toEqual(readBoard(root).board);
    expect(boardOf(root)).toBe(first);
    return { root, boardOf };
  }

  it.each(['Todo', 'Done'])('answers the same board until a card in %s changes', (column) => {
    const { root, boardOf } = kept(boardWith(column, 'one'));
    const changed = readBoard(root).board;
    changed.columns.flatMap((each) => each.cards)[0].notes = 'more';
    writeBoard(root, changed);
    expect(boardOf(root)?.columns.flatMap((each) => each.cards)[0].notes).toBe('more');
  });

  it.each([
    { file: 'columns.json', from: 'Later', to: 'Someday', column: { name: 'Someday' } },
    { file: 'column-settings.json', from: 'not started', to: 'finished', column: { type: 'finished' } },
  ])('reads the board again when only $file changed', ({ file, from, to, column }) => {
    const { root, boardOf } = kept({ columns: [newColumn('Later', [], { type: 'not started' })] });
    const path = join(root, BOARD_FOLDER_PATH, file);
    writeFileSync(path, readFileSync(path, 'utf8').replace(from, to));
    expect(boardOf(root)?.columns[0]).toMatchObject(column);
  });

  it('reads a board changed a moment ago again', () => {
    const root = project();
    writeBoard(root, boardWith('Todo', 'one'));
    const { boardOf } = boardsWhenChanged();
    expect(boardOf(root)).not.toBe(boardOf(root));
  });
});

describe('readBoard', () => {
  it('returns an empty board when the project has no .dashboard folder', () => {
    expect(columnNames(readBoard(project()).board)).toEqual(['To do', 'Doing', 'Done', 'Cancelled']);
  });

  it('reads back what writeBoard wrote', () => {
    const path = project();
    writeBoard(path, {
      columns: [newColumn('Later', [{ id: '1', title: 'a', notes: '', priority: 'medium', parent: null }])],
    });
    expect(columnNames(readBoard(path).board)).toEqual(['Later']);
  });

  it('survives a damaged file', () => {
    const path = project();
    writeRaw(path, '{"columns": [');
    expect(columnNames(readBoard(path).board)).toEqual(['To do', 'Doing', 'Done', 'Cancelled']);
  });

  // A missing file is not damage: there is nothing to salvage, so no .broken file appears.
  it('does not treat a missing file as broken', () => {
    const path = project();
    expect(readBoard(path).brokenFiles).toEqual([]);
    expect(existsSync(join(path, DASHBOARD_FOLDER_NAME, 'board.json.broken'))).toBe(false);
  });

  // A folder stands in for every errno that is not ENOENT — EMFILE, EIO, EACCES — because it is the
  // only one a test can make on demand.
  it('throws rather than reading an empty board when board.json is a folder', () => {
    const path = project();
    mkdirSync(join(path, BOARD_FILE_PATH), { recursive: true });
    expect(() => readBoard(path)).toThrow(/EISDIR/);
  });

  it('moves a damaged file aside and says where it went', () => {
    const path = project();
    writeRaw(path, '{"columns": [');
    const brokenPath = join(path, DASHBOARD_FOLDER_NAME, 'board.json.broken');
    const result = readBoard(path);
    expect(result.brokenFiles).toEqual([brokenPath]);
    expect(readFileSync(brokenPath, 'utf8')).toBe('{"columns": [');
  });

  // The salvage cannot move the file aside, and the read says so rather than drawing an empty board
  // that the next save writes over it.
  it('throws when a damaged file cannot be moved aside', () => {
    const path = project();
    writeRaw(path, '{"columns": [');
    renames.failure = Object.assign(new Error('EBUSY: resource busy or locked'), { code: 'EBUSY' });
    expect(() => readBoard(path)).toThrow(/EBUSY/);
    expect(readFileSync(join(path, BOARD_FILE_PATH), 'utf8')).toBe('{"columns": [');
  });

  it('keeps the first damaged board.json when a second one is moved aside', () => {
    const path = project();
    writeRaw(path, '{ first');
    readBoard(path);
    writeRaw(path, '{ second');
    const secondPath = join(path, DASHBOARD_FOLDER_NAME, 'board.json.2.broken');
    expect(readBoard(path).brokenFiles).toEqual([secondPath]);
    expect(readFileSync(join(path, DASHBOARD_FOLDER_NAME, 'board.json.broken'), 'utf8')).toBe('{ first');
    expect(readFileSync(secondPath, 'utf8')).toBe('{ second');
  });

  it('takes the plain no-file path on the read after a salvage', () => {
    const path = project();
    writeRaw(path, '{"columns": [');
    readBoard(path);
    expect(existsSync(join(path, DASHBOARD_FOLDER_NAME, 'board.json'))).toBe(false);
    const second = readBoard(path);
    expect(second.brokenFiles).toEqual([]);
    expect(columnNames(second.board)).toEqual(['To do', 'Doing', 'Done', 'Cancelled']);
  });
});

describe('writeBoard', () => {
  it('creates the folder and writes readable json', () => {
    const path = project();
    writeBoard(path, { columns: [newColumn('Todo', [])] });
    const text = readFileSync(join(path, BOARD_FOLDER_PATH, 'columns.json'), 'utf8');
    expect(text).toContain('\n  "columns"');
    expect(text.endsWith('\n')).toBe(true);
  });

  it('throws when the board cannot be written', () => {
    // A file where the folder should be: the write cannot succeed, and must say so rather than
    // pretend the cards were saved.
    const path = project();
    writeFileSync(join(path, DASHBOARD_FOLDER_NAME), 'in the way');
    expect(() => writeBoard(path, { columns: [] })).toThrow();
  });

  it('keeps a parent through a write and a read', () => {
    const path = project();
    writeBoard(path, { columns: [newColumn('Todo', [
      { id: '1', title: 'a', notes: '', priority: 'medium', parent: null },
      { id: '2', title: 'b', notes: '', priority: 'medium', parent: '1' },
    ])] });
    expect(readBoard(path).board.columns[0].cards[1].parent).toBe('1');
  });
});

describe('seedBoardDirectory', () => {
  it('writes the two explanation files', () => {
    const path = project();
    seedBoardDirectory(path);
    expect(readFileSync(join(path, DASHBOARD_FOLDER_NAME, 'CLAUDE.md'), 'utf8')).toContain('node "$DASHBOARD_BOARD"');
    expect(readFileSync(join(path, DASHBOARD_FOLDER_NAME, 'README.md'), 'utf8')).toContain('.dashboard');
  });

  it('writes a doc missing from a folder that is already there', () => {
    const path = project();
    mkdirSync(join(path, DASHBOARD_FOLDER_NAME), { recursive: true });
    seedBoardDirectory(path);
    expect(readFileSync(join(path, DASHBOARD_FOLDER_NAME, 'CLAUDE.md'), 'utf8')).toContain('board.json');
  });

  it('never writes through a symbolic link in place of a seeded file', () => {
    const path = project();
    mkdirSync(join(path, DASHBOARD_FOLDER_NAME), { recursive: true });
    const elsewhere = join(path, 'elsewhere.txt');
    writeFileSync(elsewhere, 'keep me');
    symlinkSync(elsewhere, join(path, DASHBOARD_FOLDER_NAME, 'CLAUDE.md'));
    seedBoardDirectory(path);
    expect(readFileSync(elsewhere, 'utf8')).toBe('keep me');
  });

  it('never writes through a symbolic link in place of the .dashboard folder', () => {
    const path = project();
    const elsewhere = join(path, 'elsewhere');
    mkdirSync(elsewhere);
    writeFileSync(join(elsewhere, 'CLAUDE.md'), 'keep me');
    symlinkSync(elsewhere, join(path, DASHBOARD_FOLDER_NAME));
    expect(seedBoardDirectory(path)).toBe(false);
    expect(readFileSync(join(elsewhere, 'CLAUDE.md'), 'utf8')).toBe('keep me');
  });

  it('rewrites a text with no version, once', () => {
    const path = project();
    seedBoardDirectory(path);
    writeFileSync(join(path, DASHBOARD_FOLDER_NAME, 'CLAUDE.md'), 'Edit board.json directly.');
    expect(seedBoardDirectory(path)).toBe(true);
    expect(readFileSync(join(path, DASHBOARD_FOLDER_NAME, 'CLAUDE.md'), 'utf8')).toBe(EXPLANATION_FOR_AGENTS);
    expect(seedBoardDirectory(path)).toBe(false);
  });

  it('leaves a text of this version or a later one alone', () => {
    const path = project();
    seedBoardDirectory(path);
    const edited = `${EXPLANATION_FOR_AGENTS}An edit.\n`;
    const newer = EXPLANATION_FOR_PEOPLE.replace(`version ${SEEDED_DOCS_VERSION}`, `version ${SEEDED_DOCS_VERSION + 1}`);
    writeFileSync(join(path, DASHBOARD_FOLDER_NAME, 'CLAUDE.md'), edited);
    writeFileSync(join(path, DASHBOARD_FOLDER_NAME, 'README.md'), newer);
    expect(seedBoardDirectory(path)).toBe(false);
    expect(readFileSync(join(path, DASHBOARD_FOLDER_NAME, 'CLAUDE.md'), 'utf8')).toBe(edited);
    expect(readFileSync(join(path, DASHBOARD_FOLDER_NAME, 'README.md'), 'utf8')).toBe(newer);
  });

  // A change to either text without a higher version reaches no project that has the old one. Raise
  // SEEDED_DOCS_VERSION, then put the new hash here.
  it('has a new version for every new text', () => {
    const hash = createHash('sha256').update(EXPLANATION_FOR_AGENTS).update(EXPLANATION_FOR_PEOPLE).digest('hex');
    expect([SEEDED_DOCS_VERSION, hash]).toEqual([3, '03b54061a33eb6952d60654a37c3bafb033abb37ced267c6d61da5bbbfe17bd1']);
  });
});

// The manager page's path is the empty one, and dashboard-folder.ts reads it as the home directory. A
// fake home stands in for the real one, so no test writes a card into the .dashboard of whoever runs it.
describe('the manager\'s own board', () => {
  const manager = MANAGER_PROJECT.path;

  it('is kept in the home directory\'s .dashboard', () => {
    inFakeHome((home) => expect(boardPath(manager)).toBe(join(home, BOARD_FILE_PATH)));
  });

  it('is in use beside the boards of the projects', () => {
    inFakeHome((home) => {
      expect(boardFoldersInUse(['/work/shop'])).toEqual([
        join(home, BOARD_FOLDER_PATH),
        join('/work/shop', BOARD_FOLDER_PATH),
      ]);
    });
  });

  it('reads back what was written there', () => {
    inFakeHome(() => {
      const { board } = readBoard(manager);
      board.columns[0].cards.push({ id: '1', title: 'renew the domain', notes: '', priority: 'high', parent: null });
      writeBoard(manager, board);
      expect(readBoard(manager).board.columns[0].cards.map((card) => card.title)).toEqual(['renew the domain']);
    });
  });

  // No repository behind the manager, so nothing a card could be shipped into.
  it('has no Ship column, new or read from the file', () => {
    inFakeHome(() => {
      expect(columnNames(readBoard(manager).board)).toEqual(['To do', 'Doing', 'Done', 'Cancelled']);
      writeBoard(manager, formerBoard());
      expect(readBoard(manager).board.columns.map((column) => column.name)).toEqual(['Backlog', 'Todo', 'Doing', 'Review', 'Done', 'Cancelled']);
    });
  });

  // The explanation files describe a project's board and the `board` command, which refuses to run in
  // the home directory.
  it('is opened without seeding the explanation files, but with a folder to watch', () => {
    inFakeHome((home) => {
      openBoard(manager);
      expect(existsSync(join(home, DASHBOARD_FOLDER_NAME))).toBe(true);
      expect(existsSync(join(home, DASHBOARD_FOLDER_NAME, 'CLAUDE.md'))).toBe(false);
      expect(existsSync(join(home, DASHBOARD_FOLDER_NAME, 'README.md'))).toBe(false);
    });
  });
});

// This repository has its own board, so its `.dashboard` docs are checked in. Change the text above and
// the app rewrites them at the next board read, an uncommitted change nobody asked for; this fails the
// moment the two drift apart, so the new text is committed with the change that made it.
describe('the .dashboard docs checked into this repository', () => {
  it('still say what a freshly seeded project would be told', () => {
    expect(readFileSync(join(DASHBOARD_FOLDER_NAME, 'CLAUDE.md'), 'utf8')).toBe(EXPLANATION_FOR_AGENTS);
    expect(readFileSync(join(DASHBOARD_FOLDER_NAME, 'README.md'), 'utf8')).toBe(EXPLANATION_FOR_PEOPLE);
  });
});
