import { describe, expect, it } from 'vitest';
import { emptyBoard, newColumn, ownProblem, type Board } from '../../shared/board/board';
import { COLUMN_EXAMPLES, exampleRows, withExample } from './column-examples';
import { newColumnDraft, withDraft, withField } from '../../shared/board/column-draft';
import { readBySaving } from './column-form';

const board = emptyBoard();
const opened = newColumnDraft(board, 1);
const [empty, ...withWork] = COLUMN_EXAMPLES;

describe('the examples a new column starts from', () => {
  it('are an empty column, then building a card, QA and review', () => {
    expect(exampleRows('').map(({ name }) => name)).toEqual(['Empty column', 'Building a card', 'QA', 'Review']);
    expect(exampleRows('rev').map(({ name }) => name)).toEqual(['Review']);
  });

  it.each(withWork)('$title shows its whole text before it is chosen, which names no skill', (example) => {
    expect(exampleRows(example.title)[0].preview).toBe(example.instruction);
    expect(example.instruction).not.toMatch(/(^|\s)\/\w|skill|claude/i);
    // When to pass and when to fail is the instruction's to say: the run is told only how.
    expect(example.instruction).toMatch(/^Pass when .* Fail when /m);
  });

  it.each(withWork)('$title is a column in progress that is sound as it is, its text read by adding it', (example) => {
    const draft = withExample(board, opened, example);
    const next = withDraft(board, null, opened, draft) as Board;
    expect(next.columns.map(({ name }) => name)).toEqual(['To do', 'Doing', example.name, 'Done', 'Cancelled']);
    expect(next.columns[2].settings).toEqual({ type: 'in progress', instruction: example.instruction });
    expect(ownProblem(next, 2)).toBeNull();
    expect(readBySaving(opened, draft)).toEqual({ instruction: example.instruction });
  });

  it('are text the person then changes', () => {
    const draft = withField(withExample(board, opened, withWork[0]), 'instruction', 'Build it my way');
    expect((withDraft(board, null, opened, draft) as Board).columns[2].instruction).toBe('Build it my way');
  });

  it('leave an empty column as it was, and a name the board has to the person', () => {
    expect(withExample(board, opened, empty)).toEqual(opened);
    const review = COLUMN_EXAMPLES[3];
    expect(withExample({ columns: [newColumn('review', [])] }, opened, review)).toEqual({ ...opened, instruction: review.instruction });
  });
});
