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
});
