import { isBefore, isFinishedColumn, pullRequestColumnIndex, type Board, type Card } from './board';

// The lines the app says on a card about its pull request, and what it reads back from them
// (board-decision-6, board-decision-28). pull-request-column.ts writes them.

export type PullRequestState = 'OPEN' | 'MERGED' | 'CLOSED';

// The three things the app says on a card, one per pull request and state. The first words are how
// the app knows it has said one already, so they never change: the title after them may.
export const SAID = { OPEN: 'opened', MERGED: 'merged', CLOSED: 'closed without merging' } as const;

export function saidPrefix(pullRequest: number, state: PullRequestState): string {
  return `Pull request #${pullRequest} ${SAID[state]}`;
}

// What one of the lines above says, or undefined for any other comment.
export function pullRequestLine(body: string): { pullRequest: number; state: PullRequestState } | undefined {
  const pullRequest = Number(/^Pull request #(\d+) /.exec(body)?.[1]);
  const state = (Object.keys(SAID) as PullRequestState[]).find((each) => body.startsWith(saidPrefix(pullRequest, each)));
  return state === undefined ? undefined : { pullRequest, state };
}

// Why a person or an agent may not write this comment, or null: the app takes such a line as its own record
// of the pull request.
export function commentRefusal(body: string): string | null {
  // Trimmed as addComment writes it.
  const line = pullRequestLine(body.trim());
  return line === undefined ? null
    : `a comment cannot start with "Pull request #${line.pullRequest}" and what became of it: the app writes that line itself, and moves the card and ends its run by it. Start with other words, as in "Note: pull request #${line.pullRequest} ..."`;
}

function mergeLine({ pullRequest, comments }: Card): { at?: string } | undefined {
  return comments?.find(({ body }) => {
    const line = pullRequestLine(body);
    return line?.pullRequest === pullRequest && line?.state === 'MERGED';
  });
}

// Whether the card's merge is on it: the last thing its pull request does.
export function merged(card: Card): boolean {
  return mergeLine(card) !== undefined;
}

// When the merge was put on the card, or -Infinity with no merge or no time on its line, so nothing counts as
// begun before it.
export function mergedAt(card: Card): number {
  const at = mergeLine(card)?.at;
  return at === undefined ? -Infinity : Date.parse(at);
}

// Whether the card's work is in or called off: its column is finished or cancelled, or its pull request merged
// and nobody has moved it back before the column for merged ones, which is how a card goes back to work.
// `column` is the index of the one the card is in.
export function isWorkOver(board: Board, column: number, card: Card): boolean {
  return isFinishedColumn(board, column)
    || (merged(card) && !isBefore(board, column, pullRequestColumnIndex(board, 'pullRequestMerged')));
}
