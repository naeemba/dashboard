import type { Board } from '../../shared/board/board';
import { columnRenames, withRenames, type ColumnRename } from '../../shared/board/column-changes';
import { cardMoves, moveText, type CardMove } from './card-moves';
import type { MovedBy } from '../records/events';
import type { LogDraft } from '../../shared/app/log-entry';

// Card moves, for the log and the app's records (`moved`), and columns renamed, for what holds a column's name
// outside the board (`renamed`). The last board each project was read or
// written with is kept here, and each new one is compared with it: a write from the app is a `card`
// entry, a change from anywhere else is a `board` one. `peek` is board-store's, handed in so this is
// tested without a folder.
export type BoardChanges = {
  seen(projectPath: string, board: Board): void;
  wrote(projectPath: string, board: Board, write: () => void): void;
  changed(projectPath: string): void;
  // A board read ahead of the watcher: a rename in it is heard at once, and its moves are left to `changed`.
  hearRenames(projectPath: string, board: Board): void;
  // The project's board as last read, written or changed, or as it is on disk when this has not seen it.
  latest(projectPath: string): Board | null;
  // Drops the board kept from an earlier open: nothing watched the folder since, so it may be out of date.
  forget(projectPath: string): void;
};

export function boardChanges(
  log: (draft: LogDraft) => void, peek: (projectPath: string) => Board | null,
  moved: (projectPath: string, move: CardMove, by: MovedBy) => void,
  renamed: (projectPath: string, renames: readonly ColumnRename[], board: Board) => void,
): BoardChanges {
  const last = new Map<string, Board>();

  function keep(projectPath: string, before: Board | undefined, after: Board): void {
    last.set(projectPath, after);
    const renames = before === undefined ? [] : columnRenames(before, after);
    if (renames.length > 0) renamed(projectPath, renames, after);
  }

  function record(projectPath: string, before: Board | undefined, after: Board, by: MovedBy): void {
    keep(projectPath, before, after);
    if (!before) return;
    for (const move of cardMoves(before, after)) {
      log(by === 'app'
        ? { level: 'info', kind: 'card', project: projectPath, message: moveText(move) }
        : { level: 'info', kind: 'board', project: projectPath, message: `moved outside the app: ${moveText(move)}` });
      moved(projectPath, move, by);
    }
  }

  return {
    // A rename is heard here too: a read that comes ahead of the watcher leaves it nothing to compare.
    seen: (projectPath, board) => { keep(projectPath, last.get(projectPath), board); },
    // The board before is found ahead of the write, so one the app never read — the manager writes every
    // open project's — is compared with what is still on disk. The moves are recorded only after the
    // write returns: a read-only project throws there, and logging first would put a move in the log
    // that never reached the file, and leave that unwritten board as the one the next write is read
    // against.
    wrote: (projectPath, board, write) => {
      const before = last.get(projectPath) ?? peek(projectPath) ?? undefined;
      write();
      record(projectPath, before, board, 'app');
    },
    hearRenames(projectPath, board) {
      const before = last.get(projectPath);
      if (before === undefined) return;
      const renames = columnRenames(before, board);
      if (renames.length === 0) return;
      last.set(projectPath, withRenames(before, renames));
      renamed(projectPath, renames, board);
    },
    // Read from disk once and kept: every change after it comes through `wrote` or `changed`.
    latest(projectPath) {
      const known = last.get(projectPath);
      if (known) return known;
      const board = peek(projectPath);
      if (board) last.set(projectPath, board);
      return board;
    },
    forget: (projectPath) => { last.delete(projectPath); },
    changed: (projectPath) => {
      const board = peek(projectPath);
      if (board) record(projectPath, last.get(projectPath), board, 'outside');
    },
  };
}
