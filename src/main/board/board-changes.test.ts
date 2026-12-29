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
    const changes = boardChanges(ignored, () => onDisk, (...move) => moved.push(move));
    changes.wrote('/work/shop', inDoing, () => {});
    onDisk = inTodo;
    changes.changed('/work/shop');
    expect(moved).toEqual([
      ['/work/shop', { card: 'a', title: 'Fix login', from: 'Todo', to: 'Doing', toType: 'in progress' }, 'app'],
      ['/work/shop', { card: 'a', title: 'Fix login', from: 'Doing', to: 'Todo', toType: 'not started' }, 'outside'],
    ]);
  });
  it('logs a move the app wrote, as a card entry', () => {
    const logged: LogDraft[] = [];
    const changes = boardChanges((draft) => logged.push(draft), () => null, ignored);
    changes.seen('/work/shop', inTodo);
    changes.wrote('/work/shop', inDoing, () => {});
    expect(logged).toEqual([{ level: 'info', kind: 'card', project: '/work/shop', message: '"Fix login" Todo → Doing' }]);
  });
  it('reads the file for the first write to a board it never saw', () => {
    const logged: LogDraft[] = [];
    const changes = boardChanges((draft) => logged.push(draft), () => inTodo, ignored);
    changes.wrote('/work/shop', inDoing, () => {});
    expect(logged).toHaveLength(1);
  });
  it('logs nothing and remembers nothing when the write throws', () => {
    const logged: LogDraft[] = [];
    const changes = boardChanges((draft) => logged.push(draft), () => null, ignored);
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
    const changes = boardChanges((draft) => logged.push(draft), () => onDisk, ignored);
    changes.wrote('/work/shop', inDoing, () => { onDisk = inDoing; });
    expect(logged).toHaveLength(1);
  });
  it('logs a move made outside the app, as a board entry', () => {
    const logged: LogDraft[] = [];
    let onDisk = inTodo;
    const changes = boardChanges((draft) => logged.push(draft), () => onDisk, ignored);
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
    const changes = boardChanges((draft) => logged.push(draft), () => onDisk, ignored);
    changes.changed('/work/shop');
    onDisk = inDoing;
    changes.changed('/work/shop');
    expect(logged).toHaveLength(1);
  });
  it('answers the board it last saw, reading the disk only for one it never saw', () => {
    let reads = 0;
    let onDisk = inTodo;
    const changes = boardChanges(() => undefined, () => { reads += 1; return onDisk; }, ignored);
    expect(changes.latest('/work/shop')).toBe(inTodo);
    expect(changes.latest('/work/shop')).toBe(inTodo);
    expect(reads).toBe(1);
    onDisk = inDoing;
    changes.changed('/work/shop');
    expect(changes.latest('/work/shop')).toBe(inDoing);
  });
});
