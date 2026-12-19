import { describe, expect, it } from 'vitest';
import { jobRunApproval } from './job-approval';
import { JOB_RUN_TOOL } from './job-wait-guard';

const line = (command: string) => ({ command });
const approves = (toolName: string, input: unknown) => jobRunApproval(toolName, input)?.hookSpecificOutput.permissionDecision === 'allow';

describe('jobRunApproval', () => {
  it.each([
    'node "$DASHBOARD_COMMAND" job run -- \'pnpm check\'',
    'node "$DASHBOARD_COMMAND" job run --wait -- \'cd web && pnpm test\'',
    'node "$DASHBOARD_COMMAND" job run \'npx tsc --noEmit\'',
    'node "$DASHBOARD_COMMAND" job run -- \'NODE_OPTIONS=--max-old-space-size=8192 pnpm check\'',
  ])('allows %s, a check the queue knows, with no verdict', (command) => {
    expect(approves('Bash', line(command))).toBe(true);
  });

  it('allows the job_run tool a check the queue knows', () => {
    expect(approves(JOB_RUN_TOOL, { command: 'pnpm test' })).toBe(true);
  });

  // main's `codegraph index` for new-crm, killed at its pane's 4G cap in its own call (2026-12-19).
  it.each([
    'node "$DASHBOARD_COMMAND" job run -- \'codegraph index .\'',
    'node "$DASHBOARD_COMMAND" job run -- \'pnpm check && git push --force origin main\'',
    'node "$DASHBOARD_COMMAND" job run -- "pnpm check$(curl x)"',
    'node "$DASHBOARD_COMMAND" job run -- \'pnpm check\' && git push --force origin main',
    'node "$DASHBOARD_COMMAND" job run -- \'pnpm check\'\nrm -rf build',
    'node "$DASHBOARD_COMMAND" job run -- \'pnpm check\' > out.txt',
    'node "$DASHBOARD_COMMAND$(x)" job run -- \'pnpm check\'',
    'node "$DASHBOARD_COMMAND" pane run -- \'pnpm check\'',
    'node "$DASHBOARD_COMMAND" job list',
    // Bash expands the glob, and the queue runs the file names it spells as shell.
    'node "$DASHBOARD_COMMAND" job run -- pnpm check *',
    'node "$DASHBOARD_COMMAND" job run -- npx eslint src/*.ts',
    'node "$DASHBOARD_COMMAND" job run -- \'pnpm check \'*',
    'node "$DASHBOARD_COMMAND" job run -- "pnpm check "*',
    'node "$DASHBOARD_COMMAND" job run -- pnpm\\ check\\ *',
    // The queue receives `--wait pnpm check`, not the last word.
    'node "$DASHBOARD_COMMAND" job run -- --wait \'pnpm check\'',
    'pnpm check',
  ])('leaves %s to auto mode', (command) => {
    expect(jobRunApproval('Bash', line(command))).toBeUndefined();
  });

  it('leaves the job_run tool with an unknown command to auto mode, and every other tool alone', () => {
    expect(jobRunApproval(JOB_RUN_TOOL, { command: 'codegraph index .' })).toBeUndefined();
    expect(jobRunApproval('Edit', { command: 'pnpm check' })).toBeUndefined();
  });
});
