import { describe, expect, it } from 'vitest';
import { doneReport, stallNotice } from '../../shared/workers/done-report';
import { reportLine } from './report-line';

const cardRow = '2:1\tterminal-2\tidle on claude-opus-5-5\t/work/api.worktrees/fix\t0ee3a66e Review "Fix it"\tfix-it\t#615 passed';

describe('reportLine', () => {
  it("folds a finished worker's notice to its worker, pane, standing and first sentence", () => {
    const notice = doneReport('api-terminal-2', '2:1', cardRow, false, 'Outcome: **opened** `#615`. CI passed.\n\nCaveats: none.');
    expect(reportLine(notice)).toBe('api-terminal-2 · pane 2:1 · idle · #615 passed — Outcome: opened #615.');
  });

  it('gives a pane with no card its state alone, and a report with no sentence end its first line', () => {
    const notice = doneReport('api-terminal-2', '2:1', '2:1\tterminal-2\tidle\t/work/api', false, '## Done\n\n- moved the file');
    expect(reportLine(notice)).toBe('api-terminal-2 · pane 2:1 · idle — Done');
  });

  it('skips a code fence to the first words, and reads a cut report', () => {
    const notice = doneReport('w', '2:1', '2:1\tterminal-2\tidle\t/work/api', false, `\`\`\`\nls\n\`\`\`\n${'x'.repeat(5000)}`);
    expect(reportLine(notice)).toMatch(/^w · pane 2:1 · idle — ls$/);
  });

  it('gives a report with no words outside a code fence no sentence', () => {
    const notice = doneReport('w', '2:1', '2:1\tterminal-2\tidle\t/work/api', false, '```\n```');
    expect(reportLine(notice)).toBe('w · pane 2:1 · idle');
  });

  it('leaves a stop, a pause and a stall unfolded', () => {
    expect(reportLine(doneReport('w', '2:1', cardRow))).toBeNull();
    expect(reportLine(doneReport('w', '2:1', cardRow, true, 'Waiting.'))).toBeNull();
    expect(reportLine(stallNotice('w', '2:1', 5, cardRow))).toBeNull();
    expect(reportLine('Stopped.')).toBeNull();
  });
});
