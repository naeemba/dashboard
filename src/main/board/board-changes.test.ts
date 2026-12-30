import { describe, expect, it } from 'vitest';
import { type Board, newColumn } from '../../shared/board/board';
import { boardChanges } from './board-changes';
import type { LogDraft } from '../../shared/app/log-entry';

const card = { id: 'a', title: 'Fix login' } as never;
const inTodo: Board = { columns: [newColumn('Todo', [card]), newColumn('Doing', [])] };
const inDoing: Board = { columns: [newColumn('Todo', []), newColumn('Doing', [card])] };

const ignored = () => undefined;

describe('boardChanges', () => {
  it('hands on each move with its card and who made it', () => {
    const moved: unknown[] = [];
    let onDisk = inTodo;
    const changes = boardChanges(ignored, () => onDisk, (...move) => moved.push(move), ignored);
    changes.wrote('/work/shop', inDoing, () => {});
    onDisk = inTodo;
    changes.changed('/work/shop');
    expect(moved).toEqual([
      ['/work/shop', { card: 'a', title: 'Fix login', from: 'Todo', to: 'Doing', toType: 'in progress' }, 'app'],
      ['/work/shop', { card: 'a', title: 'Fix login', from: 'Doing', to: 'Todo', toType: 'not started' }, 'outside'],
    ]);
  });
  it('hands on a renamed column, by the app and from outside, and no move of its cards', () => {
    const moved: unknown[] = [];
    const renamed: unknown[] = [];
    const inNext: Board = { columns: [newColumn('Next', [card]), newColumn('Doing', [])] };
    let onDisk = inTodo;
    const changes = boardChanges(ignored, () => onDisk, (...move) => moved.push(move), (project, renames) => renamed.push([project, renames]));
    changes.wrote('/work/shop', inNext, () => {});
    onDisk = inTodo;
    changes.changed('/work/shop');
    expect(renamed).toEqual([['/work/shop', [{ from: 'Todo', to: 'Next' }]], ['/work/shop', [{ from: 'Next', to: 'Todo' }]]]);
    expect(moved).toEqual([]);
  });

  it('hears a rename in a read that comes ahead of the watcher', () => {
    const renamed: unknown[] = [];
    const inNext: Board = { columns: [newColumn('Next', [card]), newColumn('Doing', [])] };
    const changes = boardChanges(ignored, () => inNext, ignored, (_project, renames, board) => renamed.push([renames, board]));
    changes.seen('/work/shop', inTodo);
    changes.seen('/work/shop', inNext);
    changes.changed('/work/shop');
    expect(renamed).toEqual([[[{ from: 'Todo', to: 'Next' }], inNext]]);
  });

  it('hears a rename in the queue\'s read once, and leaves the moves with it to the watcher', () => {
    const moved: unknown[] = [];
    const renamed: unknown[] = [];
    const other = { id: 'b', title: 'Add search' } as never;
    const before: Board = { columns: [newColumn('Todo', [card, other]), newColumn('Doing', [])] };
    const after: Board = { columns: [newColumn('Next', [card]), newColumn('Doing', [other])] };
    const changes = boardChanges(ignored, () => after, (_project, { card: id, from, to }) => moved.push([id, from, to]), (_project, renames) => renamed.push(renames));
    changes.seen('/work/shop', before);
    changes.hearRenames('/work/shop', after);
    expect(moved).toEqual([]);
    changes.changed('/work/shop');
    expect(renamed).toEqual([[{ from: 'Todo', to: 'Next' }]]);
    expect(moved).toEqual([['b', 'Next', 'Doing']]);
  });

  it('logs a move the app wrote, as a card entry', () => {
    const logged: LogDraft[] = [];
    const changes = boardChanges((draft) => logged.push(draft), () => null, ignored, ignored);
    changes.seen('/work/shop', inTodo);
    changes.wrote('/work/shop', inDoing, () => {});
    expect(logged).toEqual([{ level: 'info', kind: 'card', project: '/work/shop', message: '"Fix login" Todo → Doing' }]);
  });
  it('reads the file for the first write to a board it never saw', () => {
    const logged: LogDraft[] = [];
    const changes = boardChanges((draft) => logged.push(draft), () => inTodo, ignored, ignored);
    changes.wrote('/work/shop', inDoing, () => {});
    expect(logged).toHaveLength(1);
  });
  it('logs nothing and remembers nothing when the write throws', () => {
    const logged: LogDraft[] = [];
    const changes = boardChanges((draft) => logged.push(draft), () => null, ignored, ignored);
    changes.seen('/work/shop', inTodo);
    expect(() => changes.wrote('/work/shop', inDoing, () => { throw new Error('EACCES'); })).toThrow('EACCES');
    expect(logged).toEqual([]);
    // Still compared with the board on disk, so the move is logged once it finally lands.
    changes.wrote('/work/shop', inDoing, () => {});
    expect(logged).toHaveLength(1);
  });
  it('reads the file before the write, not after it', () => {
    const logged: LogDraft[] = [];
    let onDisk = inTodo;
    const changes = boardChanges((draft) => logged.push(draft), () => onDisk, ignored, ignored);
    changes.wrote('/work/shop', inDoing, () => { onDisk = inDoing; });
    expect(logged).toHaveLength(1);
  });
  it('logs a move made outside the app, as a board entry', () => {
    const logged: LogDraft[] = [];
    let onDisk = inTodo;
    const changes = boardChanges((draft) => logged.push(draft), () => onDisk, ignored, ignored);
    changes.seen('/work/shop', inTodo);
    onDisk = inDoing;
    changes.changed('/work/shop');
    expect(logged).toEqual([{
      level: 'info', kind: 'board', project: '/work/shop', message: 'moved outside the app: "Fix login" Todo → Doing',
    }]);
  });
  it('logs nothing for a change to a board it never saw, but remembers it', () => {
    const logged: LogDraft[] = [];
    let onDisk = inTodo;
    const changes = boardChanges((draft) => logged.push(draft), () => onDisk, ignored, ignored);
    changes.changed('/work/shop');
    onDisk = inDoing;
    changes.changed('/work/shop');
    expect(logged).toHaveLength(1);
  });
  it('answers the board it last saw, reading the disk only for one it never saw', () => {
    let reads = 0;
    let onDisk = inTodo;
    const changes = boardChanges(() => undefined, () => { reads += 1; return onDisk; }, ignored, ignored);
    expect(changes.latest('/work/shop')).toBe(inTodo);
    expect(changes.latest('/work/shop')).toBe(inTodo);
    expect(reads).toBe(1);
    onDisk = inDoing;
    changes.changed('/work/shop');
    expect(changes.latest('/work/shop')).toBe(inDoing);
  });
});
