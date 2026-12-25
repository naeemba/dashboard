import { ipcMain } from 'electron';
import type { Channels, RemoteTarget } from '../app/channels';
import { isClientChannel } from '../remote-host/remote-protocol';
import { LOCAL_SCREEN } from '../../shared/remote-host/screens';

// The host's own window reaches the table through ipcMain, as LOCAL_SCREEN. When this app is a client
// of another host, every channel that is not the screen's own goes to that host instead; the table is
// bypassed, not emptied, so disconnecting brings the local session straight back.
export function registerWithIpc(table: Channels, remote: () => RemoteTarget | null): void {
  for (const channel of table.handled()) {
    ipcMain.handle(channel, (_event, ...channelArguments: unknown[]) => {
      const target = remote();
      return target && !isClientChannel(channel) ? target.invoke(channel, channelArguments) : table.invoke(LOCAL_SCREEN, channel, channelArguments);
    });
  }
  for (const channel of table.listened()) {
    ipcMain.on(channel, (_event, ...channelArguments: unknown[]) => {
      const target = remote();
      if (target && !isClientChannel(channel)) target.send(channel, channelArguments);
      else table.dispatch(LOCAL_SCREEN, channel, channelArguments);
    });
  }
}
