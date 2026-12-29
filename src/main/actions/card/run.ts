import type { Refused } from '../../../shared/app/bridge';
import { selectionOf } from '../../../shared/board/board';
import { runAgainRefusal } from '../../../shared/board/column-entry';
import { brokenFilesRefusal } from '../../board/board-cli';
import { action, type CardIdPorts } from '../action';
import { isAsked, whileAsked, type Asking } from './asking';
import { cardInput, type CardInput } from './card-input';
import type { CardMovePorts } from './move';

export type CardRunPorts = CardIdPorts & Pick<CardMovePorts, 'read' | 'projectBoard' | 'run'> & {
  // The cards being moved, or whose run is being asked for, now.
  asking: Asking;
  // Why this column's run of the card is not over, or null (column-runs.ts).
  underWay(projectPath: string, id: string, column: string): string | null;
  // What the card's columns counted of it starts over.
  personMoved(id: string): void;
};

// The column a card is in run on it again, asked for by the person on the board (board-decision-26). The
// screen's alone: an agent that could ask for it would get past the limits on its own runs. It counts as the
// person's move does, so it starts those over.
export const cardRun = action<CardRunPorts, CardInput, { output: string }>('card.run', {
  words: [],
  cardIds: ['id'],
  input: cardInput,
  async run(ports, { projectPath, id }): Promise<{ output: string } | Refused> {
    // Asked first, and of memory alone. A key held down asks again before the first ask is in the queue, as a
    // key pressed just after a move does before the move's own run is, and would run the column twice.
    if (isAsked(ports.asking, id)) return { refused: 'the card\'s column is being started on it already' };
    if (!ports.projectBoard(projectPath)) return { refused: 'only a card on a project\'s own board runs its column' };
    const { board, brokenFiles } = ports.read(projectPath);
    if (brokenFiles.length > 0) return { refused: brokenFilesRefusal(brokenFiles) };
    const at = selectionOf(board, id);
    if (at === null) return { refused: `card ${id} is not on the board` };
    const refusal = runAgainRefusal(board, at.column);
    if (refusal !== null) return { refused: refusal };
    const { name } = board.columns[at.column];
    const underWay = ports.underWay(projectPath, id, name);
    if (underWay !== null) return { refused: underWay };
    return whileAsked(ports.asking, id, () => {
      ports.personMoved(id);
      return ports.run({ projectPath, id, column: name, returnTo: null, askedFrom: null, source: 'user' });
    });
  },
});
