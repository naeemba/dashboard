import { ranked, type SearchRow } from '../../shared/app/fuzzy';
import { listedColumn, type Board } from '../../shared/board/board';
import type { ColumnDraft } from './column-form';

// What a new column can start from (board-decision-35). Its text is copied into the column's form and is the
// person's from then on. It names no skill and no agent, since a board's people may have neither. How to report
// a result is not said here: every run is told that (run-prompt.ts).
export type ColumnExample = { title: string; about: string; name: string; instruction?: string };

export const COLUMN_EXAMPLES: readonly ColumnExample[] = [
  { title: 'Empty column', about: 'Starts nothing: cards are moved by hand', name: '' },
  {
    title: 'Building a card', about: 'An agent builds it and opens a pull request', name: 'Building',
    instruction: `Build what the card asks for.

Read the card and its comments first: a comment can say what an earlier try got wrong. Read the rules this project has for people who change it, if there are any. Write tests for what you build, and run the project's own checks.

Then commit, push the branch and open a pull request, or push to the one that is open. Say in it what changed, why, and how you tested it. A project with no remote gets the commit alone.

Pass when all the card asks for is built and the checks pass. Fail when you could not get there, and say what is in the way.`,
  },
  {
    title: 'QA', about: 'An agent tries the change as a person would', name: 'QA',
    instruction: `Try out the change on this branch, and see whether it does what the card asks for.

Read the card and its comments, then what the branch changes. Run the project and use it as a person would: try each thing the card asks for, then what somebody could easily do wrong. Change no code, and say so when there was something you could not try.

Pass when everything the card asks for works. Fail when something does not, and say for each what you did, what should have happened, and what happened.`,
  },
  {
    title: 'Review', about: 'An agent reads the change for mistakes', name: 'Review',
    instruction: `Review what this branch changes, compared with the base branch.

Read the card and its comments, then every changed file with the code around it. Look for mistakes, cases nobody handled, security problems, missing tests, and code that is harder to follow than it has to be. Hold it to the rules this project has, if there are any. Change no code.

Pass when nothing has to change before this is merged. Fail when something does, and say for each the file, the line and what goes wrong.`,
  },
];

export function exampleRows(query: string): SearchRow<ColumnExample>[] {
  return ranked([...COLUMN_EXAMPLES], ({ title }) => title, query)
    .map((example) => ({ name: example.title, detail: example.about, choice: example, preview: example.instruction ?? 'No instruction. You can write one in the form.' }));
}

// The new column's form filled in from the example. A name the board has already is left for the person to choose.
export function withExample(board: Board, draft: ColumnDraft, { name, instruction }: ColumnExample): ColumnDraft {
  return { ...draft, name: listedColumn(board, name) === -1 ? name : '', ...(instruction !== undefined && { instruction }) };
}
