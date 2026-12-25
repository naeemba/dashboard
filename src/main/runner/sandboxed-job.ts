import { readFileSync, rmSync } from 'node:fs';
import { posixQuoted } from '../../shared/panes/shell';
import { UNSCOPED } from '../processes/scope';
import type { SandboxRequest } from '../sandbox/sandbox-request';
import { startInSandbox } from '../sandbox/start-in-sandbox';

// A job of the app's queue that an agent in the sandbox asked for (docs/jobs/README.md): the same command, log
// and exit code as any job, with the command itself in a sandbox like the agent's. Run by the pane host as
// `node runner-entry.mjs --job <file>`, in the job's own scope.

export type SandboxedJob = { sandbox: SandboxRequest; folder: string; command: string };

// Answers the command's exit code. The file has what the agent's environment has, so it goes at once.
export async function runSandboxedJob(file: string, runtimeFile: string): Promise<number> {
  const { sandbox, folder, command } = JSON.parse(readFileSync(file, 'utf8')) as SandboxedJob;
  rmSync(file);
  // The sandbox's sockets go in the temporary folder, and a socket's path has about 100 characters: the job's own
  // folder can be longer. The command gets the agent's folder, from its sandbox.
  for (const name of ['TMPDIR', 'TMP', 'TEMP']) delete process.env[name];
  // The sandbox's library closes paths of its own in the folder the process stands in.
  process.chdir(sandbox.recordsFolder);
  const started = await startInSandbox(
    sandbox, { program: sandbox.environment.SHELL ?? '/bin/sh', programArguments: ['-c', `cd ${posixQuoted(folder)} || exit\n${command}`] },
    { runtimeFile, scope: UNSCOPED },
  );
  if ('refused' in started) {
    process.stderr.write(`${started.refused}\n`);
    return 1;
  }
  const { process: child, ended } = started;
  child.stdin?.end();
  child.stdout?.pipe(process.stdout);
  child.stderr?.pipe(process.stderr);
  for (const signal of ['SIGTERM', 'SIGHUP', 'SIGINT'] as const) process.once(signal, () => child.kill());
  const { code, reason } = await ended;
  if (reason !== undefined) process.stderr.write(`${reason}\n`);
  if (started.isProtected) {
    await started.look(({ title, description }) => process.stderr.write(`${title}. ${description}\n`));
    started.release();
  }
  return code ?? 1;
}
