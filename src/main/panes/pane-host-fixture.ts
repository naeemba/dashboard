import { paneHostAddress, prepareHostSocket } from './pane-host-protocol';

// The socket the app would use with this folder as its user data, made ready as the host makes it.
export function hostSocketIn(folder: string): string {
  const socketPath = paneHostAddress(process.platform, folder)?.socket ?? '';
  prepareHostSocket(process.platform, socketPath);
  return socketPath;
}
