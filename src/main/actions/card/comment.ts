import type { Board } from '../../../shared/board/board';
import { brokenFilesRefusal, runBoardCommand } from '../../board/board-cli';
import { action, isRefused, type CardIdPorts } from '../action';
import { isFilledText } from '../input';
import { cardInput, type CardInput } from './card-input';

// A comment written by the app: for a worker in the sandbox, which cannot write the board itself, and for one in
// a card's worktree, whose own write can miss the checkout's board. Everyone else's `board comment` is the
// command's own write.

type CardCommentInput = CardInput & { text: string };
type CardCommentPorts = CardIdPorts & {
  read(projectPath: string): { board: Board; brokenFiles: string[] };
  write(projectPath: string, board: Board): void;
};

export const cardComment = action<CardCommentPorts, CardCommentInput, { output: string }>('card.comment', {
  words: ['id', 'text'],
  cardIds: ['id'],
  input(raw) {
    const card = cardInput(raw);
    if (isRefused(card)) return card;
    return isFilledText(raw.text) ? { ...card, text: raw.text } : { refused: 'comment needs something to say' };
  },
  async run(ports, { projectPath, id, text }) {
    const { board, brokenFiles } = ports.read(projectPath);
    if (brokenFiles.length > 0) return { refused: brokenFilesRefusal(brokenFiles) };
    const commented = runBoardCommand(board, ['comment', id, text]);
    if (!commented.ok) return { refused: commented.message };
    if (commented.board !== null) ports.write(projectPath, commented.board);
    return { output: commented.output };
  },
});
