import { proxyLine, readProxy, type BrowserProxy } from '../../../shared/browser/proxy';
import { action } from '../action';

// `dashboard browser proxy set` and `clear`: browser.proxy written in settings.json, with no app
// needed. A running app takes the change when the file does (settings.adopt) and gives it to every
// project's browser at once (browser.proxy). The port (writeSettingsSection, settings-store.ts) writes
// every other line back as it was and throws for a file that does not read as an object.

export type SettingsProxyPorts = {
  // Null takes the block out of the file, as it was before one was set.
  writeFile(proxy: BrowserProxy | null): void;
};

export const settingsProxy = action<SettingsProxyPorts, { proxy: BrowserProxy | null }, { output: string }>('settings.proxy', {
  words: [],
  input: ({ proxy }) => {
    if (proxy === null) return { proxy };
    const read = readProxy(proxy);
    return 'refused' in read ? read : { proxy: read };
  },
  async run(ports, { proxy }) {
    ports.writeFile(proxy);
    return { output: proxyLine(proxy) };
  },
});
