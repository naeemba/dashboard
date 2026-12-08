import path from 'node:path';
import { paneKey } from '../panes/pane-host-protocol';

// How a job runs in the pane host (jobs-decision-3): a headless pane whose shell writes the command's
// output to the job's log and its exit code to a file beside it. The pane host keeps the shell through
// an app restart, and both files outlive the host, so a job that ends while no app is connected (the
// host tells nobody then) is still read back at the next launch.

// The folder in a pane host key that names no project: jobs are the app's, on no page. A project's key
// carries its absolute path, which this never is.
export const JOB_HOST_FOLDER = 'dashboard-jobs';

// The pane host key of job `j<n>`, its temporary folder's too.
export const jobKey = (id: string) => paneKey(JOB_HOST_FOLDER, Number(id.slice(1)));

// The job's log, and the file its exit code is written to, in the jobs folder of the app's user data.
export const jobLog = (folder: string, id: string) => path.join(folder, `${id}.log`);
export const exitFile = (log: string) => log.replace(/\.log$/, '.exit');

// The wrapper, run by sh with the log, the exit file, then the command's own shell and its words.
// Nothing is read from a terminal: a job that asks a question would wait on one nobody types into.
const WRAPPER = 'log=$1 status=$2; shift 2; "$@" >"$log" 2>&1 </dev/null; code=$?; printf \'%s\\n\' "$code" >"$status"; exit "$code"';

// The POSIX sh a command is run by: Git's, found on the PATH, on Windows. A job's and a worktreeSetup's.
export const posixShell = (platform: NodeJS.Platform) => platform === 'win32' ? 'sh' : '/bin/sh';

// What the pane host runs: sh, the wrapper, and the command in the shell the asking call ran it in (its
// SHELL), so what parsed there parses here. Its folder and environment are the asking call's.
// ponytail: POSIX sh, so a Windows machine needs Git's sh on its PATH, as Claude Code's own Bash does.
export function jobArguments(command: string, log: string, environment: Readonly<Record<string, string>>, platform = process.platform): { file: string; args: string[] } {
  const shell = environment.SHELL ?? '/bin/sh';
  return { file: posixShell(platform), args: ['-c', WRAPPER, 'dashboard-job', log, exitFile(log), shell, '-c', command] };
}

// The exit code the wrapper wrote, or null when it wrote none (the job was killed with its shell).
export function writtenExit(text: string | null): number | null {
  const code = text === null ? NaN : Number(text.trim());
  return text !== null && text.trim() !== '' && Number.isInteger(code) ? code : null;
}

// The last `count` lines of a log's end, blank trailing lines left out.
export function lastLines(text: string, count: number): string[] {
  const lines = text.replace(/\s+$/, '').split('\n');
  return lines[0] === '' && lines.length === 1 ? [] : lines.slice(-count);
}
