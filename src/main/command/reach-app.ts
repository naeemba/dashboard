import { HOOK_VERBS } from '../workers/session-cli';
import { isRestartRequest } from '../workers/app-handshake';

// Which socket a command asks the app on, starting the app first when none answers. Only a command that
// needs the running app may start it (`pane ...`, `project open/close/focus`): `project list` asks what
// is open without starting it, and the board works on files, or a Claude session in another repo
// listing its cards would make a window pop up.
//
// Starting the app is what the person running the command asked for in that moment; quitting,
// restarting or replacing it is never this command's.

// Long enough for a cold start with every project's shells to spawn, short enough to be told why
// before reaching for Ctrl-C.
const LAUNCH_TIMEOUT = 30000;
const POLL_INTERVAL = 250;

export type ReachPorts = {
  // DASHBOARD_SOCKET: the app that opened this pane, which may have quit since.
  paneSocket: string | undefined;
  // The socket the app last wrote to its userData folder (app-address.ts), read fresh each time.
  pointed(): string | null;
  connects(socketPath: string): Promise<boolean>;
  // Starts the app detached, or null when this command does not know where the app is.
  start: (() => void) | null;
  sleep(milliseconds: number): Promise<void>;
  now(): number;
};

export type Reached = { ok: true; socket: string } | { ok: false; message: string };

// A hook (HOOK_VERBS) whose app has quit is answered with the line instead. A restart with no app
// running has nothing to restart: a start would only bring a window up nobody asked for.
export function mayStartApp(commandArguments: readonly string[]): boolean {
  return !HOOK_VERBS.includes(commandArguments[0]) && !isRestartRequest(commandArguments);
}

export const NOT_RUNNING = 'no Dashboard is running — start it with `dashboard`';

export function launchTimedOut(milliseconds: number): string {
  return `started Dashboard, but it did not answer within ${milliseconds / 1000} seconds — `
    + 'if its window is up, ask again; if not, start it with `dashboard` and read what it says';
}

export async function reachApp(ports: ReachPorts, mayStart: boolean, timeout = LAUNCH_TIMEOUT): Promise<Reached> {
  // The pane's own app first, then whichever one wrote the file: a pane whose app was restarted
  // reaches the new one.
  if (ports.paneSocket && await ports.connects(ports.paneSocket)) return { ok: true, socket: ports.paneSocket };
  const pointed = ports.pointed();
  if (pointed && await ports.connects(pointed)) return { ok: true, socket: pointed };
  if (!mayStart || ports.start === null) return { ok: false, message: NOT_RUNNING };
  ports.start();
  const deadline = ports.now() + timeout;
  while (ports.now() < deadline) {
    await ports.sleep(POLL_INTERVAL);
    const latest = ports.pointed();
    if (latest && await ports.connects(latest)) return { ok: true, socket: latest };
  }
  return { ok: false, message: launchTimedOut(timeout) };
}
