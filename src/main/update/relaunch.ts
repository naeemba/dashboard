import { spawn } from 'node:child_process';

// The restart onto a new build on Linux, in place of Electron's app.relaunch() (updates-rule-2): that one
// starts its relauncher through Chromium's LaunchProcess, which sets PR_SET_NO_NEW_PRIVS on it, and the
// new app and every terminal under it inherit the flag, so sudo refuses to run. A shell Node spawns gets
// no such flag. It waits for this app's process to be gone, not just for EOF on its stdin: Electron
// closes Node's pipes while Chromium is still flushing profile files such as the browser's cookies, and
// a new app started then could open them mid-write. Started before the single-instance lock is
// released, the new app would quit.
const WAIT_THEN_EXEC = 'read -r _; while kill -0 "$1" 2>/dev/null; do sleep 0.1; done; shift; exec "$@" </dev/null';

export function relaunchCommand(
  waitForPid: number,
  execPath: string,
  args: readonly string[],
): { command: string; args: string[] } {
  return { command: '/bin/sh', args: ['-c', WAIT_THEN_EXEC, 'relaunch', String(waitForPid), execPath, ...args] };
}

// Starts this app again with its own arguments once it exits.
export function relaunchDetached(): void {
  const command = relaunchCommand(process.pid, process.execPath, process.argv.slice(1));
  // The new app writes to the same journal or terminal as this one, as app.relaunch() left it.
  const child = spawn(command.command, command.args, { detached: true, stdio: ['pipe', 'inherit', 'inherit'] });
  // A shell that failed to start leaves the quit going on unrestarted, rather than a throw in main.
  child.on('error', () => undefined);
  child.unref();
}
