import { answerKeys, openOverlay } from '../app/overlay';
import type { DashboardBridge, InstructionShown } from '../../shared/app/bridge';
import { textToAgreeOf, type Board } from '../../shared/board/board';
import type { RunMark } from '../../shared/board/column-run';
import { failureText } from '../../shared/errors/failure';
import { enterDoes, hasMoreBelow, instructionKeys } from './instruction-enter';
import { shownInstruction } from './shown-instruction';

export const waitsToBeRead = (mark: RunMark | undefined): mark is RunMark => mark?.ended === 'instruction to read';

type Reading = { projectPath: string; bridge: Pick<DashboardBridge, 'agreeToInstruction'>; onNotice(message: string): void; onError(message: string): void };

// The instruction a card waits on, shown for the person to agree to. What was shown is what is sent, so a text
// written while they read is not agreed to.
export async function askToRead({ projectPath, bridge, onNotice, onError }: Reading, board: Board, mark: RunMark | undefined, closed: () => void): Promise<void> {
  if (!waitsToBeRead(mark)) return onNotice('This card waits on no instruction');
  const { column } = mark;
  const instruction = textToAgreeOf(board, column);
  if (instruction === undefined) return onNotice(`${column} has no instruction any more`);
  const agreed = await instructionDialog(column, instruction);
  closed();
  if (!agreed) return;
  await sendAgreement({ projectPath, bridge, onNotice, onError }, { column, instruction });
}

export async function sendAgreement({ projectPath, bridge, onNotice, onError }: Reading, read: Omit<InstructionShown, 'projectPath'>): Promise<void> {
  try {
    const answer = await bridge.agreeToInstruction({ projectPath, ...read });
    onNotice('refused' in answer ? answer.refused : answer.output);
  } catch (error: unknown) {
    onError(`Instruction not agreed to: ${failureText(error)}`);
  }
}

// A column's instruction, shown once before its first run on this computer (board-decision-24). Answers whether
// the person lets it run.
function instructionDialog(column: string, instruction: string): Promise<boolean> {
  return new Promise((resolve) => {
    function close(agreed: boolean): void {
      remove();
      resolve(agreed);
    }
    const { dialog, keys, remove } = openOverlay('instruction', () => close(false), {
      size: 'medium', title: ['board', `The instruction of ${column}`],
    });
    const about = document.createElement('p');
    about.className = 'confirm-question';
    about.textContent = `An agent does this with each card that enters ${column}. Nobody at this computer has read it before: it came from git, an agent or an edit of the file.`;
    const text = document.createElement('pre');
    text.className = 'instruction-text';
    text.dir = 'auto';
    text.textContent = shownInstruction(instruction);
    dialog.append(about, text);
    dialog.focus();
    let shownAt = 0;
    function shown(): void {
      shownAt = performance.now();
      keys.textContent = instructionKeys(hasMoreBelow(dialog));
    }
    shown();
    dialog.addEventListener('scroll', shown);
    // The keys line takes its room from the text once it is filled, and so does a smaller window. A frame later,
    // as a line that wraps resizes the text again, which the browser reports as an error inside the callback.
    new ResizeObserver(() => requestAnimationFrame(shown)).observe(dialog);
    answerKeys(dialog, (key) => {
      if (key === 'Escape') return close(false);
      const does = enterDoes(hasMoreBelow(dialog), performance.now() - shownAt);
      if (does === 'agrees') return close(true);
      if (does === 'nothing') return;
      // Less than what is shown, so no line is passed over.
      dialog.scrollBy({ top: dialog.clientHeight * 0.8 });
      // Not left to the scroll event: that comes a frame later, and an Enter before it could agree.
      shown();
    });
  });
}
