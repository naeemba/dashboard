import type { Refused } from '../../../shared/app/bridge';
import { isColumnNamed, listedColumn, moveCardById, selectionOf, type Board } from '../../../shared/board/board';
import { brokenFilesRefusal } from '../../board/board-cli';
import { action, isRefused, needless, type CardIdPorts } from '../action';
import { isFilledText } from '../input';
import { cardInput, type CardInput } from './card-input';

type CardSitInput = CardInput & { from: string; to: string };

type CardSitPorts = CardIdPorts & {
  read(projectPath: string): { board: Board; brokenFiles: string[] };
  // Written and sent to origin behind it, as the app's own move.
  write(projectPath: string, board: Board): void;
};

// The card of a column's run put where that column has it sit while the run works, and back when the run ends
// without moving it (board-decision-32). Never card.move: the card enters neither column, so neither starts
// anything. Synchronous, as whoever calls it reads the board next. The runs' alone, with no door of its own.
export const cardSit = action<CardSitPorts, CardSitInput, { output: string }>('card.sit', {
  words: [],
  cardIds: ['id'],
  input(raw) {
    const card = cardInput(raw);
    if (isRefused(card)) return card;
    const { from, to } = raw;
    return isFilledText(from) && isFilledText(to) ? { ...card, from, to } : { refused: 'a card sits from one column in another' };
  },
  async run(ports, { projectPath, id, from, to }): Promise<{ output: string } | Refused> {
    const { board, brokenFiles } = ports.read(projectPath);
    const at = selectionOf(board, id);
    const isElsewhere = at !== null && !isColumnNamed(board.columns[at.column].name, from);
    // A card the board cannot find may be the one whose file is broken, so that is said first.
    if (!isElsewhere && brokenFiles.length > 0) return { refused: brokenFilesRefusal(brokenFiles) };
    if (at === null || isElsewhere) return needless(`card ${id} is not in ${from} any more`);
    const moved = moveCardById(board, id, listedColumn(board, to));
    if (moved === null) return { refused: `${to} is not a column of the board` };
    ports.write(projectPath, moved);
    return { output: `card ${id} sits in ${to}` };
  },
});
