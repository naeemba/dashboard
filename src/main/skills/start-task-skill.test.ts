import { describe, expect, it } from 'vitest';
import { reportAsk } from '../../shared/workers/done-report';
import { mainSessionName } from '../workers/dispatch';
import { START_TASK_SKILL } from './start-task-skill';
import { TICKET_METHOD } from './ticket-method';
import { WORK_CARD_SKILL } from './work-card-skill';

describe('the start-task skill', () => {
  it('is typed by hand only, so its description costs no session any context', () => {
    expect(START_TASK_SKILL).toMatch(/^---\nname: start-task\n[^]*\ndisable-model-invocation: true\n---\n/);
  });

  // skills-decision-4: one method, so the two never drift.
  it('carries the same method as /work-card', () => {
    expect(START_TASK_SKILL).toContain(TICKET_METHOD);
    expect(WORK_CARD_SKILL).toContain(TICKET_METHOD);
  });

  // The gate tells a dispatched worker from a person by this line: reworded, every worker would stop
  // after its plan and wait for a go nobody gives.
  it('gates on the words every dispatched worker is told to report with', () => {
    const quoted = /`(your report to\s+main-)\.\.\.`/.exec(TICKET_METHOD)?.[1].replace(/\s+/g, ' ');
    expect(quoted).toBe('your report to main-');
    expect(reportAsk(mainSessionName('/work/api'))).toContain(quoted);
  });
});
