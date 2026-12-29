import { join } from 'node:path';
import type { Board } from '../../shared/board/board';
import { readRecord } from '../app/record-file';
import { replaceFileIfChanged } from '../app/replace-file';

// The board a checkout last published while it could not be brought up to origin, which is what its next
// edits are measured from (board-decision-5). A file in git's own folder for the checkout, since the app
// and the `board` command both sync, and there git status never lists it.
//
// `headBoard` names the board at the HEAD it was published from. A checkout whose HEAD holds another board
// has moved since, so what is kept says nothing of it.
//
// ponytail: the last writer wins. Two syncs of one checkout ending out of order keep the older board, and
// the edits after it are replayed once more; a lock when that is seen to matter.
const PUBLISHED_FILE = 'dashboard-published-board.json';

export function publishedBoard(gitDirectory: string, headBoard: string): Board | null {
  const kept = readRecord(join(gitDirectory, PUBLISHED_FILE));
  return kept.headBoard === headBoard ? kept.board as Board : null;
}

// Never thrown: the board is on origin by now, and a caller told otherwise would make its edit again.
export function keepPublishedBoard(gitDirectory: string, headBoard: string, board: Board): void {
  try {
    replaceFileIfChanged(join(gitDirectory, PUBLISHED_FILE), JSON.stringify({ headBoard, board }));
  } catch {
    // The next sync measures from the board before this one, or from HEAD's.
  }
}
