import type { Channels } from '../app/channels';
import { outputPauses } from './output-pauses';
import type { PaneShell } from './pane-shell';
import type { Address } from '../messages/message-store';
import type { Screens } from '../../shared/remote-host/screens';
import { MAIN_INDEX, paneFromId } from '../../shared/panes/terminals';
import { screenKey } from '../../shared/workers/screen-key';

// What a pane sends the main process: its keystrokes, its size, a request to restart its shell, and a
// banner for it. Main-process wiring only, out of main.ts because main had reached its 600-line
// ceiling. Main hands over what only it holds — the live shells, the recorded sizes, pane.restart,
// and the way to the renderer.
export function registerPaneChannels(table: Channels, main: {
  shells: Map<string, PaneShell>;
  screens: Screens;
  // pane.restart: the pane's shell started again unless one runs, its old scope stopped.
  restart(id: string): void;
  // project.focus, on the pane the banner named.
  land(paneId: string): void;
  // The window to the front, for a banner that named no pane (a status-bar error).
  raise(): void;
  // A banner on this machine's desk, and what a click on it does.
  notify(title: string, body: string, clicked: () => void): void;
}): void {
  // Clicking the banner is the answer to it: the app comes forward, and the renderer is told which pane
  // to land on. Without that half you arrive at whatever project you were last on and go looking for the
  // pane the banner had already named. Only this machine's window is told: the banner shows on the
  // desk it was raised on, and a remote screen landing on the pane would be answering a banner it never saw.
  // The status bar's banner names no pane, so anything not a string only raises the window.
  table.on('notification:show', (_screen, title: string, body: string, paneId: unknown) => {
    main.notify(title, body, () => {
      if (typeof paneId === 'string') main.land(paneId);
      else main.raise();
    });
  });

  table.on('pty:input', (_screen, id: string, data: string) => {
    main.shells.get(id)?.write(data);
  });
  // Recorded whether or not a shell is listening, because the pane that has none is exactly the pane
  // about to get one: a pane whose shell exited, the editor before nvim is started, a pane a ship is
  // about to take. The record is what pane.restart spawns at; sizeOfPane holds why.
  table.on('pty:resize', (screen, id: string, cols: number, rows: number) => {
    main.screens.resize(screen, id, { cols, rows });
    fitShell(main.shells, main.screens, id);
  });
  const pauses = outputPauses(main.shells);
  table.on('pty:pause', pauses.pause);
  table.on('pty:resume', pauses.resume);
  table.on('pty:restart', (_screen, id: string) => main.restart(id));
}

// A screen that leaves stops voting on the size of every pane it drew, so each shell goes to what the
// screens still looking at it ask for. A pane nobody has measured keeps the size it has.
export function resizeShellsToScreens(shells: Map<string, PaneShell>, screens: Screens): void {
  for (const id of shells.keys()) fitShell(shells, screens, id);
}

// Puts a shell at the size the screens agree on. A size it already has is not sent again: every resize
// is a SIGWINCH, and a full-screen program in the pane redraws on each one, so a second screen
// reporting the same size, or one leaving that did not hold the smallest, would flash every pane.
function fitShell(shells: Map<string, PaneShell>, screens: Screens, id: string): void {
  const shell = shells.get(id);
  const size = screens.sizeOf(id);
  if (!shell || !size || (shell.cols === size.cols && shell.rows === size.rows)) return;
  shell.resize(size.cols, size.rows);
}

// The window to the front, then the renderer to the pane: project.focus's landing, for a notification
// click and `dashboard project focus`. Landing on the pane is no use behind a window that is not on
// screen.
export function landOnPane(window: { raise(): void; send(channel: string, ...payload: unknown[]): void }, paneId: string): void {
  window.raise();
  window.send('notification:click', paneId);
}

// ponytail: a fixed pause; a pty that echoes slower than this still gets the Enter inside the paste.
const TYPED_ENTER_DELAY = 150;

// Every control character but a tab and a newline. In a terminal one is a key press: a Ctrl+C or an Escape
// in another session's message would stop the worker it is sent to.
// eslint-disable-next-line no-control-regex -- control characters are what it looks for
const KEY_PRESSES = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/g;

// `pane send`: Enter a moment after the text, not in the same write. An agent's prompt reads one burst
// as a paste and keeps a carriage return inside it as a newline instead of sending.
export function typeIntoPane(write: (data: string) => void, text: string): void {
  write(text.replace(KEY_PRESSES, ''));
  setTimeout(() => write('\r'), TYPED_ENTER_DELAY);
}

// How a worker is prompted in either kind of pane, for pane.send and the browser's question about a
// worker's tabs: a Claude screen's prompt when `screenPrompt` takes it, else its terminal's. The
// two are looked up when typed, since main makes the panes after the browser that asks. Nothing is
// typed into a pane whose session is being replaced (pane-handovers.ts): answered with why, which
// pane.send refuses with and a notice, with nobody to tell, drops.
export function panePrompt(ports: {
  screenPrompt(id: string, text: string, from: Address | null): boolean;
  terminalPrompt(id: string, text: string, from: Address | null): void;
  // Why the session `from` may not say it to the one in the pane now, or null.
  stopped(from: Address | null, id: string): string | null;
  handoverRefusal(id: string): string | null;
}) {
  // `from` is the session whose words they are, null for the app's own.
  return (id: string, text: string, from: Address | null = null): string | null => {
    const refused = ports.handoverRefusal(id) ?? ports.stopped(from, id);
    if (refused !== null) return refused;
    if (!ports.screenPrompt(id, text, from)) ports.terminalPrompt(id, text, from);
    return null;
  };
}

// The watchdog's interrupt of a session (watchdog.ts), as you would stop it: an agent of the runner's by its
// cancel, a page's Claude main and a Claude screen through their session, by the slot or screen key it runs
// under, any other pane by Escape typed into its shell.
export type PaneInterruptPorts = {
  shell(id: string): { write(data: string): void } | undefined;
  isScreen(id: string): boolean;
  interrupt(key: number): void;
  // Whether the pane has an agent of the runner's.
  cancelAgent(id: string): boolean;
};

export function paneInterrupt(ports: PaneInterruptPorts) {
  return (id: string): void => {
    const { slot, index } = paneFromId(id);
    if (ports.cancelAgent(id)) return;
    if (index === MAIN_INDEX) ports.interrupt(slot);
    else if (ports.isScreen(id)) ports.interrupt(screenKey(id));
    else ports.shell(id)?.write('\x1b');
  };
}
