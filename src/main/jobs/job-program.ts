import { askRunningApp } from '../workers/session-socket';
import { LINE_VARIABLE } from '../line/line-words';
import { JOB_REQUEST, OUTSIDE_PANE, parseJobCommand, type JobCommand, type JobRequest } from './job-cli';

// The words on the session socket that send the command for the pane this process runs in, with
// `folder` and this process's environment, which is what the job runs with: the node and pnpm on its
// PATH, the worktree it stands in. null outside a pane the app opened. The `job` program and the
// heavy-run guard, which registers a lone whole run itself (jobs-decision-11), send the same request.
// An agent in the sandbox names no pane and hands on no environment: the app knows both (agent-rights.ts).
export function jobRequestWords(command: JobCommand, folder: string): string[] | null {
  if (process.env[LINE_VARIABLE] !== undefined) return [JOB_REQUEST, '', '', JSON.stringify(command.verb === 'run' ? { ...command, folder, environment: {} } : command)];
  // Every pane the app opens carries these, and nothing else does.
  const pane = process.env.DASHBOARD_PANE;
  const paneProject = process.env.DASHBOARD_PANE_PROJECT;
  if (!pane || !paneProject || process.env.DASHBOARD_SOCKET === undefined) return null;
  // JSON leaves out a variable that is unset.
  const environment = process.env as Record<string, string>;
  const request: JobRequest = command.verb === 'run' ? { ...command, folder, environment } : command;
  return [JOB_REQUEST, pane, paneProject, JSON.stringify(request)];
}

// The whole of the `job` program outside job-cli.ts and the app: the words parsed, and the command sent
// for the pane it runs in, from the folder of the call that ran it.
export async function runJobProgram(words: readonly string[]): Promise<number> {
  const parsed = parseJobCommand(words);
  if (!parsed.ok) {
    process.stderr.write(`${parsed.message}\n`);
    return 1;
  }
  const request = jobRequestWords(parsed.command, process.cwd());
  if (request === null) {
    process.stderr.write(`${OUTSIDE_PANE}\n`);
    return 1;
  }
  return askRunningApp(request);
}
