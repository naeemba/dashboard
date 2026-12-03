import { describe, expect, it } from 'vitest';
import { MANAGER_SLOT } from '../manager/manager';
import { EDITOR_INDEX, terminalId } from '../panes/terminals';
import { doneReport, isDoneReport, stallNotice } from './done-report';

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

  it("hands main a finished worker's last message whole, as its report, and a paused one's tail", () => {
    const message = `${'x'.repeat(700)}\n\nOutcome: done.`;
    const finished = doneReport('api-terminal-2', '2:1', 'idle', false, message);
    expect(finished).toMatch(/has finished its turn with nothing left running\./);
    expect(finished.endsWith(`ended the turn with:\n\n${message}`)).toBe(true);
    expect(finished).not.toContain('without sending you a report');
    expect(isDoneReport(finished)).toBe(true);
    const paused = doneReport('api-terminal-2', '2:1', 'idle', true, message);
    expect(paused).toMatch(/without sending you a report\..*Its last message: …x+ Outcome: done\.$/);
    expect(doneReport('api-terminal-2', '2:1', 'idle')).toContain('has stopped without sending you a report.');
  });
});
