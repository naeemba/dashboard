import type { PaneShell } from '../panes/pane-shell';
import { resizeShellsToScreens } from '../panes/pane-channels';
import type { HeldForRemote } from './remote-ipc';
import { replaySession } from './session-replay';
import { startRemoteHost, type RemoteHost } from './remote-host';
import { isTimerOn } from '../../shared/features/features';
import type { Screens } from '../../shared/remote-host/screens';

// What the host needs from the main process, which holds all of it. Out of main.ts because main had
// reached its 600-line ceiling; this is only the plumbing between the two.
export type HeldByMain = HeldForRemote & {
  shells: Map<string, PaneShell>; screens: Screens; hold(message: string): void; forgetLayout(screen: string): void;
};

// After the join replay a screen gets the same pushes as everyone. A screen that leaves stops voting
// on pane sizes, so the shells are resized to whoever is left, and its layout no longer keeps a pane
// open. No port in the settings means the host is off, and nothing listens. The port is read once, at
// launch; `follow` opens or closes it when the feature is turned over, a joined screen dropped.
export function startHost(held: HeldByMain): (RemoteHost & { follow(): void }) | null {
  const { port, bind } = held.settings().host;
  if (port === null) return null;
  const listen = (): RemoteHost => startRemoteHost(port, bind, {
    table: held.table,
    token: () => held.settings().host.token,
    version: held.version,
    onJoin: (_screen, send) => replaySession(held, send),
    onLeave(screen) {
      held.screens.forget(screen);
      held.forgetLayout(screen);
      resizeShellsToScreens(held.shells, held.screens);
    },
    log: held.log,
    hold: held.hold,
  });
  let host: RemoteHost | null = null;
  function follow(): void {
    const isOn = isTimerOn('screen-heartbeat', null);
    if (isOn === (host !== null)) return;
    host?.close();
    host = isOn ? listen() : null;
  }
  follow();
  return { follow, broadcast: (...pushed) => host?.broadcast(...pushed), close: () => host?.close() };
}
