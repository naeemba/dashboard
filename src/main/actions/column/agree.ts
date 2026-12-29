import type { InstructionShown } from '../../../shared/app/bridge';
import { action, isRefused } from '../action';
import { isFilledText, projectInput } from '../input';

export type ColumnAgreePorts = {
  instructionOf(projectPath: string, column: string): string | undefined;
  agreed(projectPath: string, instruction: string): void;
};

// The person at this computer has read a column's instruction and lets it run (board-decision-24). The screen's
// alone: no word of the command. It names the text that was shown, so one written in the meantime is not agreed to.
export const columnAgree = action<ColumnAgreePorts, InstructionShown, { output: string }>('column.agree', {
  words: [],
  input(raw) {
    const project = projectInput(raw);
    if (isRefused(project)) return project;
    const { column, instruction } = raw;
    return isFilledText(column) && isFilledText(instruction) ? { ...project, column, instruction } : { refused: 'agreeing needs a column and the instruction that was read' };
  },
  async run(ports, { projectPath, column, instruction }) {
    if (ports.instructionOf(projectPath, column) !== instruction) return { refused: `The instruction of ${column} has changed since it was shown. Read it again.` };
    ports.agreed(projectPath, instruction);
    return { output: `${column} runs its instruction on this computer from now on` };
  },
});
