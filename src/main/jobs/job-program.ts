import { askRunningApp } from '../workers/session-socket';
import { JOB_REQUEST, OUTSIDE_PANE, parseJobCommand, type JobRequest } from './job-cli';

// The whole of the `job` program outside job-cli.ts and the app: the words parsed, and the command sent
// for the pane it runs in, with the folder and environment of the call that ran it, which is what the
// job runs with: the node and pnpm on its PATH, the worktree it stands in.
export async function runJobProgram(words: readonly string[]): Promise<number> {
  const parsed = parseJobCommand(words);
  if (!parsed.ok) {
    process.stderr.write(`${parsed.message}\n`);
    return 1;
  }
  // Every pane the app opens carries these, and nothing else does.
  const pane = process.env.DASHBOARD_PANE;
  const paneProject = process.env.DASHBOARD_PANE_PROJECT;
  if (!pane || !paneProject || process.env.DASHBOARD_SOCKET === undefined) {
    process.stderr.write(`${OUTSIDE_PANE}\n`);
    return 1;
  }
  const { command } = parsed;
  // JSON leaves out a variable that is unset.
  const environment = process.env as Record<string, string>;
  const request: JobRequest = command.verb === 'run' ? { ...command, folder: process.cwd(), environment } : command;
  return askRunningApp([JOB_REQUEST, pane, paneProject, JSON.stringify(request)]);
}
