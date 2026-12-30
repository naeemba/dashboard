import type { InstructionShown } from '../../../shared/app/bridge';
import { action, isRefused } from '../action';
import { isFilledText, projectInput } from '../input';

export type ColumnAgreePorts = {
  // The instruction, with the agent and model the column names (textToAgree in column-type.ts).
  textToAgreeOf(projectPath: string, column: string): string | undefined;
  hasRead(projectPath: string, instruction: string): boolean;
  agreed(projectPath: string, instruction: string): void;
};

// The person at this computer has read a column's instruction and lets it run (board-decision-24). The screen's
// alone: no word of the command. It names the text that was shown, so one written in the meantime is not agreed to.
// Saving the column's form agrees to the text written there.
export const columnAgree = action<ColumnAgreePorts, InstructionShown, { output: string }>('column.agree', {
  words: [],
  input(raw) {
    const project = projectInput(raw);
    if (isRefused(project)) return project;
    const { column, instruction, changedFrom } = raw;
    return isFilledText(column) && isFilledText(instruction) && (changedFrom === undefined || isFilledText(changedFrom)) ? { ...project, column, instruction, changedFrom } : { refused: 'agreeing needs a column and the instruction that was read' };
  },
  async run(ports, { projectPath, column, instruction, changedFrom }) {
    if (ports.textToAgreeOf(projectPath, column) !== instruction) return { refused: `The instruction of ${column} has changed since it was shown. Read it again.` };
    if (changedFrom !== undefined && !ports.hasRead(projectPath, changedFrom)) return { refused: `Nobody at this computer has read the instruction of ${column} yet. It is shown before its first run.` };
    ports.agreed(projectPath, instruction);
    return { output: `${column} runs its instruction on this computer from now on` };
  },
});
