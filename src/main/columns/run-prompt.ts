import { COMMAND } from '../agents/instructions/guides';
import type { BaseBranch } from '../app/base-branch';
import { RUN_RESULTS } from '../../shared/board/column-run';

// What a run's agent is started on (board-decision-23). The instruction is first and as it was written, so
// one that names a skill (`/qa`) runs it. The card is last: it is what a prompt too long loses the end of.

export type RunBrief = {
  instruction: string;
  column: string;
  // Where the card goes on each, undefined when it stays.
  pass?: string;
  fail?: string;
  cardId: string;
  inSandbox: boolean;
  branch: string;
  base: BaseBranch;
  // The project's preview recipe, '' for none.
  recipe: string;
  // The card and its subtasks, as `board show` prints them.
  card: string;
};

const goes = (target: string | undefined): string => (target === undefined ? 'leaves the card where it is, for the person' : `moves the card to ${target}`);

// Claude Code runs the first form without asking (dispatch.ts's allow rules); the sandbox has only the second.
function resultCommands(cardId: string, inSandbox: boolean): string {
  const board = inSandbox ? `${COMMAND} board` : 'node "$DASHBOARD_BOARD"';
  return RUN_RESULTS.map((result) => `    ${board} result ${cardId} ${result} "<reason>"`).join('\n');
}

export function runPrompt({ instruction, column, pass, fail, cardId, inSandbox, branch, base, recipe, card }: RunBrief): string {
  return [
    instruction,
    `That is the instruction of the board's column ${column}, for the card below, which has just entered it. The app started you`
      + ` for this alone, in the card's worktree, on its branch ${branch}. The base branch is ${base.branch}, on the remote ${base.remote}.`,
    `When you are done, commit what you changed, then report your result with one of these commands, once:\n\n${resultCommands(cardId, inSandbox)}\n\n`
      + 'The app acts on that command alone, never on what you write in a message. The reason is a sentence or two that goes on the'
      + ' card for whoever has it next: what you checked and found, and on a fail what has to change.'
      + ` Pass ${goes(pass)}; fail ${goes(fail)}. Do not move the card yourself. Your pane closes after the turn you report in.`,
    recipe,
    card,
  ].filter((part) => part !== '').join('\n\n');
}

// Sent once to an agent that stopped without a result.
export function askForResult(cardId: string, column: string, inSandbox: boolean): string {
  return `You stopped without reporting the result of ${column}. Report it now with one of these commands, or the run ends without one:\n\n${resultCommands(cardId, inSandbox)}`;
}
