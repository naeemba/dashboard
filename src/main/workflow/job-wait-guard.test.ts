import { describe, expect, it } from 'vitest';
import { JOB_RUN_TOOL, jobWaitGuard } from './job-wait-guard';
import { DASHBOARD_TOOLS, MCP_SERVER_NAME } from '../command/mcp-tools';

const reason = (answer: ReturnType<typeof jobWaitGuard>) => answer?.hookSpecificOutput.permissionDecisionReason;
const bash = (command: string, extra: object = {}) => reason(jobWaitGuard('Bash', { command, ...extra }, true));
const WAIT = 'node "$DASHBOARD_COMMAND" job run --wait -- \'pnpm check\'';

describe('jobWaitGuard', () => {
  it('names the job_run tool the MCP server serves', () => {
    expect(DASHBOARD_TOOLS.map((each) => `mcp__${MCP_SERVER_NAME}__${each.name}`)).toContain(JOB_RUN_TOOL);
  });

  // A subagent that called the tool was told to end its turn, which it cannot, and ran tsc twice.
  it('refuses the job_run tool to a subagent, naming the wait in Bash, and lets a worker have it', () => {
    expect(reason(jobWaitGuard(JOB_RUN_TOOL, { command: 'pnpm check' }, true))).toContain(`${WAIT} in a call of its own`);
    expect(jobWaitGuard(JOB_RUN_TOOL, { command: 'pnpm check' }, false)).toBeUndefined();
    expect(reason(jobWaitGuard(JOB_RUN_TOOL, {}, true))).toContain("job run --wait -- '<command>'");
    expect(jobWaitGuard('Read', { file_path: 'a.ts' }, true)).toBeUndefined();
  });

  // Piped through tail, the answer lost the line saying how the job ended.
  it.each([
    `${WAIT} | tail -25`,
    `${WAIT} 2>&1 | tail -40`,
    `${WAIT} &> /tmp/out | tail -40`,
    `cd web && ${WAIT} | grep -E "passed|failed"`,
    'node "$DASHBOARD_COMMAND" job run --wait \'pnpm check\' | tail -25',
  ])('refuses a pipe after the wait: %s', (command) => {
    expect(bash(command)).toContain('a pipe after it');
  });

  it('refuses the wait in the background', () => {
    expect(bash(WAIT, { run_in_background: true })).toContain('in the foreground');
  });

  it.each([
    WAIT,
    `cd web && ${WAIT}`,
    'node "$DASHBOARD_COMMAND" job run -- \'pnpm check\' | tail -3',
    'node "$DASHBOARD_COMMAND" job run -- \'pnpm test --wait\' | tail -3',
    'node "$DASHBOARD_COMMAND" job run --wait -- \'pnpm lint | cat\'',
    'node "$DASHBOARD_COMMAND" job run pnpm test --wait | tail -3',
    'pnpm test | tail',
    `git commit -F - <<'EOF'\nRun ${WAIT} | tail -25 to see\nEOF`,
  ])('lets through %s', (command) => {
    expect(bash(command)).toBeUndefined();
  });
});
