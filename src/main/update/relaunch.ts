import { spawn, type ChildProcess } from 'node:child_process';

// The restart onto a new build on Linux, in place of Electron's app.relaunch() (updates-rule-2): that one
// starts its relauncher through Chromium's LaunchProcess, which sets PR_SET_NO_NEW_PRIVS on it, and the
// new app and every terminal under it inherit the flag, so sudo refuses to run. A shell Node spawns gets
// no such flag. It waits for this app to exit, its stdin reaching EOF once the app's end of the pipe
// closes, since a new app started sooner finds the single-instance lock held and quits.
const WAIT_THEN_EXEC = 'read -r _; exec "$@" </dev/null';

export function relaunchCommand(execPath: string, args: readonly string[]): { command: string; args: string[] } {
  return { command: '/bin/sh', args: ['-c', WAIT_THEN_EXEC, 'relaunch', execPath, ...args] };
}

// Held so the pipe's write end stays open until this process exits, whatever the collector does.
let waiting: ChildProcess | null = null;

export function relaunchDetached(execPath: string, args: readonly string[]): void {
  const command = relaunchCommand(execPath, args);
  waiting = spawn(command.command, command.args, { detached: true, stdio: ['pipe', 'ignore', 'ignore'] });
  waiting.unref();
}
