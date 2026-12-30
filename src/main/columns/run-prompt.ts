import { COMMAND } from '../agents/instructions/guides';
import type { BaseBranch } from '../app/base-branch';
import { RUN_VERDICTS, type RunResult } from '../../shared/board/column-run';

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

const goes = (target: string | undefined, column: string): string => (target === undefined ? `leaves the card in ${column}, for the person` : `moves the card to ${target}`);

// Claude Code runs the first form without asking (dispatch.ts's allow rules); the sandbox has only the second.
const boardCommand = (inSandbox: boolean): string => (inSandbox ? `${COMMAND} board` : 'node "$DASHBOARD_BOARD"');
const resultCommand = (cardId: string, inSandbox: boolean, result: RunResult, text: string): string => `    ${boardCommand(inSandbox)} result ${cardId} ${result} "<${text}>"`;
const resultCommands = (cardId: string, inSandbox: boolean): string =>
  RUN_VERDICTS.map((result) => resultCommand(cardId, inSandbox, result, 'reason')).join('\n');
const questionCommand = (cardId: string, inSandbox: boolean): string =>
  `When you cannot go on without an answer from the person, ask it with this command and end your turn:\n\n${resultCommand(cardId, inSandbox, 'question', 'question')}\n\n`
  + 'The person sees that question alone, so put in it what they need to answer. The card stays where it is, and the answer comes to you here, as your next message.';

// The next agent is a new one: what stayed in this one's conversation is lost when its pane closes.
const handover = (cardId: string, inSandbox: boolean): string =>
  'The next agent on this card sees nothing of this conversation: the reason you report, with what you put on the card before it, is all it gets.'
  + ` So first put on the card what you tried, what you saw and, on a fail, what has to change:\n\n    ${boardCommand(inSandbox)} comment ${cardId} "<text>"`
  // Refused where the session may not push, since the board is.
  + (inSandbox ? '\n\nIf that is refused, neither it nor your reason reaches the next agent, only what you commit: say it in your last message, for the person.' : '');

export function runPrompt({ instruction, column, pass, fail, cardId, inSandbox, branch, base, recipe, card }: RunBrief): string {
  return [
    instruction,
    `That is the instruction of the board's column ${column}, for the card below, which has just entered it. The app started you`
      + ` for this alone, in the card's worktree, on its branch ${branch}. The base branch is ${base.branch}, on the remote ${base.remote}.`,
    `When you are done, commit what you changed. ${handover(cardId, inSandbox)}\n\n`
      + `Then, as your last step, report your result with one of these commands, once:\n\n${resultCommands(cardId, inSandbox)}\n\n`
      + 'The app acts on that command alone, never on what you write in a message. The reason is a sentence or two that sums it up,'
      + ' and goes on the card too.'
      + ` Pass ${goes(pass, column)}; fail ${goes(fail, column)}. Do not move the card yourself. Your pane closes after the turn you report in,`
      + ' even when the person is typing to you.',
    questionCommand(cardId, inSandbox),
    recipe,
    card,
  ].filter((part) => part !== '').join('\n\n');
}

// Sent once to an agent that stopped without a result. After a restart its turn may have been cut off, and a
// result asked of half the work would be reported on it.
export function askForResult(cardId: string, column: string, inSandbox: boolean, isAfterRestart: boolean): string {
  const goOn = isAfterRestart ? 'The app was restarted while you were on this card. If that cut your work off, go on from where you were and finish it first.\n\n' : '';
  return `${goOn}You stopped without reporting the result of ${column}. ${handover(cardId, inSandbox)}\n\n`
    + `Then report the result with one of these commands, or the run ends without one:\n\n${resultCommands(cardId, inSandbox)}\n\n${questionCommand(cardId, inSandbox)}`;
}
