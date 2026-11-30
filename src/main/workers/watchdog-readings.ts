import { readdirSync, statSync } from 'node:fs';
import { environmentOf, procProcesses } from '../processes/process-table';
import path from 'node:path';
import type { WorkflowRun } from './watchdog';

// What the watchdog reads off the machine (watchdog.ts): the shells a pane's session still runs, from
// /proc, and the workflow run its session wrote last, from Claude Code's transcripts. Each answers
// nothing where there is nothing to read, never throws.

// Whether a process is a shell the pane's session runs: started `<shell> -c`, as Claude Code starts a
// Bash call and a monitor, carrying the pane's id and project as every process the pane starts does
// (leasedPaneEnvironment). The pane's own shell takes no -c, and Claude itself is no shell. The
// environment is read only for a shell.
export function isPaneShell(argv: readonly string[], environment: () => readonly string[], id: string, projectPath: string): boolean {
  if (argv[1] !== '-c') return false;
  const variables = environment();
  return variables.includes(`DASHBOARD_PANE=${id}`) && variables.includes(`DASHBOARD_PANE_PROJECT=${projectPath}`);
}

// How many shells the pane's session runs now, or null where there is no /proc to read.
// ponytail: a mac has no /proc, so a lost task is never seen there.
export function shellsOfPane(id: string, projectPath: string): number | null {
  const processes = procProcesses();
  return processes === null ? null : processes.filter(({ pid, argv }) => isPaneShell(argv, () => environmentOf(pid), id, projectPath)).length;
}

const lastWrite = (file: string): number => statSync(file).mtimeMs;

// The run of the transcript's session whose agents wrote last, and when: Claude Code keeps each run's
// agent transcripts in `<session>/subagents/workflows/<run id>/`, beside `<session>.jsonl`, and the
// folder's name is the run id the Workflow tool resumes from.
export function lastWorkflowRun(transcript: string): WorkflowRun | null {
  const runs = path.join(transcript.replace(/\.jsonl$/, ''), 'subagents', 'workflows');
  try {
    return readdirSync(runs).reduce<WorkflowRun | null>((latest, runId) => {
      const folder = path.join(runs, runId);
      const writtenAt = Math.max(lastWrite(folder), ...readdirSync(folder).map((file) => lastWrite(path.join(folder, file))));
      return latest === null || writtenAt > latest.writtenAt ? { runId, writtenAt } : latest;
    }, null);
  } catch {
    return null;
  }
}
