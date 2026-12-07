import { describe, expect, it } from 'vitest';
import { MANAGER_SLOT } from '../manager/manager';
import { EDITOR_INDEX, terminalId } from '../panes/terminals';
import { cut, doneReport, isDoneReport, stallNotice } from './done-report';

// DONE_REPORT is built from terminals.ts's pane-id source: a copy of the spelling here would keep
// passing while the app's ids moved on.
describe('isDoneReport', () => {
  it('reads every id terminalId writes in the notices the app sends', () => {
    for (const id of [terminalId(2, 1), terminalId(MANAGER_SLOT, 3), terminalId(12, 10), terminalId(2, EDITOR_INDEX)]) {
      expect(isDoneReport(doneReport('api-terminal-2', id, 'idle'))).toBe(true);
      expect(isDoneReport(stallNotice('api-terminal-2', id, 5, 'working'))).toBe(true);
    }
  });

  it("reads a notice that says why the worker's session ended, on one line", () => {
    const notice = doneReport('api-terminal-2', '2:1', 'idle', false, 'Running tsc.', 'Claude Code process exited\nwith code 137 (out of memory)');
    expect(notice).toContain('Its session ended on its own: Claude Code process exited with code 137 (out of memory). Its last message: Running tsc.');
    expect(isDoneReport(notice)).toBe(true);
  });

  it("hands main a finished worker's last message whole, as its report, and a paused one's two ends", () => {
    const message = `${'x'.repeat(700)}\n\nOutcome: done.`;
    const finished = doneReport('api-terminal-2', '2:1', 'idle', false, message);
    expect(finished).toMatch(/has finished its turn with nothing left running\./);
    expect(finished.endsWith(`ended the turn with:\n\n${message}`)).toBe(true);
    expect(finished).not.toContain('without sending you a report');
    expect(isDoneReport(finished)).toBe(true);
    const paused = doneReport('api-terminal-2', '2:1', 'idle', true, message);
    expect(paused).toMatch(/without sending you a report\..*Its last message: x{300} … 115 characters cut … x+ Outcome: done\.$/);
    expect(doneReport('api-terminal-2', '2:1', 'idle')).toContain('has stopped without sending you a report.');
  });

  it('cuts a long report in its middle, keeping its outcome, and names where the whole of it is', () => {
    const message = `Outcome: opened #12.\n${'x'.repeat(8800)}\nCaveats: none.`;
    const notice = doneReport('api-terminal-2', '2:1', 'idle', false, message);
    const report = notice.slice(notice.indexOf('\n\n') + 2);
    expect(report.startsWith('Outcome: opened #12.\n')).toBe(true);
    expect(report.endsWith('\nCaveats: none.')).toBe(true);
    expect(report).toContain('\n\n… 4,836 characters cut …\n\n');
    expect(notice).toContain('`pane report 2:1` prints the whole of it');
    expect(isDoneReport(notice)).toBe(true);
    expect(doneReport('api-terminal-2', '2:1', 'idle', false, 'Outcome: done.')).not.toContain('pane report');
  });
});

describe('cut', () => {
  it('keeps a text that fits whole, and cuts a longer one to its length plus the mark', () => {
    expect(cut('abcdef', 6)).toBe('abcdef');
    expect(cut('abcdefghij', 4, ' ')).toBe('ab … 6 characters cut … ij');
    expect(cut('abcdefghij', 3, ' ')).toBe('ab … 7 characters cut … j');
  });
});
