import { describe, expect, it } from 'vitest';
import { reportAsk } from '../../shared/workers/done-report';
import { mainSessionName } from '../workers/dispatch';
import { startTaskSkill } from './start-task-skill';

const START_TASK_SKILL = startTaskSkill();

describe('the start-task skill', () => {
  it('is typed, never picked by the model, so its description costs no session any context', () => {
    expect(START_TASK_SKILL).toMatch(/^---\nname: start-task\n[^]*\ndisable-model-invocation: true\n[^]*---\n/);
  });

  // The gate tells a dispatched worker from a person by this line: reworded, every worker would stop
  // after its plan and wait for a go nobody gives.
  it('gates on the words every dispatched worker is told to report with', () => {
    const quoted = /`(your report to\s+main-)\.\.\.`/.exec(START_TASK_SKILL)?.[1].replace(/\s+/g, ' ');
    expect(quoted).toBe('your report to main-');
    expect(reportAsk(mainSessionName('/work/api'))).toContain(quoted);
  });

  // The gate reads the prompt's last line, and the app puts the report line last: the prompt has to
  // be the skill's last text for the two to be the same line.
  it('ends on the prompt, so its last line is the prompt\'s', () => {
    expect(START_TASK_SKILL.trimEnd().endsWith('\n$ARGUMENTS')).toBe(true);
  });
});
