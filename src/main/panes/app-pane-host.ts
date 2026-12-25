import path from 'node:path';
import type { LogDraft } from '../../shared/app/log-entry';
import { stopOrWarn } from '../actions/pane/close';
import { stopScope } from '../processes/launch-scopes';
import { launchPaneHost, paneHost } from './pane-host-client';
import { olderHostSockets, paneHostAddress, renewPipeToken } from './pane-host-protocol';

// The app's pane host with its real ports, out of core.ts: where its program and its socket are.
export function appPaneHost({ userData, home, version, buildFolder, lost, log }: {
  userData: string; home: string; version: string; buildFolder: string; lost(message: string): void; log(draft: LogDraft): void;
}) {
  // Built and unpacked, since `node` is what runs it.
  const entry = path.join(buildFolder, 'pane-host-entry.js');
  const address = paneHostAddress(process.platform, userData);
  return paneHost({
    socket: address?.socket ?? null,
    token: address?.token, older: olderHostSockets(process.platform, userData, address?.token), build: version,
    launch: () => {
      if (address !== null) launchPaneHost(process.env.SHELL, entry, address.socket, home, address.tokenFile);
    },
    impostor: () => renewPipeToken(userData),
    lost,
    stopScope: (unit) => void stopOrWarn({ stopScope, log }, unit, 'pane-host.older', {}),
  });
}
