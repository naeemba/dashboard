import { describe, expect, it } from 'vitest';
import { doneReport, stallNotice } from '../../shared/workers/done-report';
import { heldNoticesText } from '../../shared/chat/held-notices';
import { noticeLine, reportLine } from './report-line';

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

  it('skips a code fence to the prose after it, and reads a cut report', () => {
    const notice = doneReport('w', '2:1', '2:1\tterminal-2\tidle\t/work/api', false, `\`\`\`bash\npnpm test\n\`\`\`\nAll green. ${'x'.repeat(5000)}`);
    expect(reportLine(notice)).toBe('w · pane 2:1 · idle — All green.');
  });

  it('reads links, emphasis and a table as plain text, and skips a table to the prose', () => {
    const row = '2:1\tterminal-2\tidle\t/work/api';
    expect(reportLine(doneReport('w', '2:1', row, false, 'Opened [#615](https://github.com/o/r/pull/615). CI passed.')))
      .toBe('w · pane 2:1 · idle — Opened #615.');
    expect(reportLine(doneReport('w', '2:1', row, false, 'Fixed the *stale* cache. Done.')))
      .toBe('w · pane 2:1 · idle — Fixed the stale cache.');
    expect(reportLine(doneReport('w', '2:1', row, false, '| Card | PR |\n| --- | --- |\n| a | #1 |\n\nShipped both.')))
      .toBe('w · pane 2:1 · idle — Shipped both.');
  });

  it('reads a list item or a quote by its first prose, not its sub-list or second paragraph', () => {
    const row = '2:1\tterminal-2\tidle\t/work/api';
    const line = (report: string) => reportLine(doneReport('w', '2:1', row, false, report));
    expect(line('1. Merged #12\n   - tests green\n2. Next')).toBe('w · pane 2:1 · idle — Merged #12');
    expect(line('- Shipped the fold\n  - two files')).toBe('w · pane 2:1 · idle — Shipped the fold');
    expect(line('- Opened the PR\n\n  CI passed.')).toBe('w · pane 2:1 · idle — Opened the PR');
    expect(line('> Summary\n>\n> All done.')).toBe('w · pane 2:1 · idle — Summary');
    expect(line('> ```\n> code\n> ```\n> Then prose.')).toBe('w · pane 2:1 · idle — Then prose.');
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

describe('noticeLine', () => {
  const row = '2:1\tterminal-2\tidle\t/work/api';

  it("reads a finished worker's notice as its folded line", () => {
    expect(noticeLine(doneReport('w', '2:1', row, false, 'Opened #615.'))).toBe('w · pane 2:1 · idle — Opened #615.');
  });

  it('names a stopped or stalled worker, its pane and what befell it', () => {
    expect(noticeLine(doneReport('w', '2:1', row))).toBe('w · pane 2:1 — has stopped without sending you a report.');
    expect(noticeLine(stallNotice('w', '2:1', 12, row)))
      .toBe('w · pane 2:1 — has shown no sign of life for 12 minutes: no prompt has gone in and no tool has finished.');
  });

  it('names why a session ended on its own, a full stop in the reason and a last message after it', () => {
    expect(noticeLine(doneReport('w', '2:1', row, false, undefined, 'killed: out of memory')))
      .toBe('w · pane 2:1 — session ended: killed: out of memory');
    expect(noticeLine(doneReport('w', '2:1', row, false, 'Running tests.', 'exit 137. Killed.')))
      .toBe('w · pane 2:1 — session ended: exit 137. Killed');
  });

  it('reads the clause quoted in a stalled command or a paused worker\'s last message as no ended session', () => {
    const tool = { name: 'Bash', about: 'grep "Its session ended on its own: " src', minutes: 9 };
    expect(noticeLine(stallNotice('w', '2:1', 12, row, tool)))
      .toBe('w · pane 2:1 — has shown no sign of life for 12 minutes: Bash has been running 9 minutes: grep "Its session ended on its own: " src.');
    const quoted = 'Checked that the notice reads `Its session ended on its own: killed.` as before.';
    expect(noticeLine(doneReport('w', '2:1', row, true, quoted))).not.toContain('— session ended');
  });

  it("reads the app's held block as its notices", () => {
    expect(noticeLine(heldNoticesText(['review started on #12', 'start queued']))).toBe('review started on #12; start queued');
  });

  it('reads any other notice as its first sentence', () => {
    expect(noticeLine('The session ended. Start it again.')).toBe('The session ended.');
  });
});
