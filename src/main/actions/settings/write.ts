import type { Settings } from '../../../shared/settings/settings';
import type { Refused } from '../../../shared/app/bridge';
import { isRecord } from '../../../shared/app/is-record';
import { action } from '../action';

// The app's one writer of the settings: the settings screen, launch's host token and a remote join
// saving the address it joined (`dashboard budget --cap` writes through settings.cap). Each change is
// kept as main's live copy with the shell it picks, then written. The launch tidy (tidySettingsFile,
// settings-store.ts) still rewrites the file's own lines outside it.

export type SettingsWritePorts = {
  // The file, written privately and without this build's defaults (settings-store.ts). A refusal is
  // writeSettings's: a link chain it will not write through, or a file that does not read.
  writeFile(settings: Settings): Refused | undefined;
  pickShell(settings: Settings): string;
  // Main's live copy, which every reader asks.
  keep(settings: Settings, shellCommand: string): void;
};

export const settingsWrite = action<SettingsWritePorts, { settings: Settings }, { output: string; shellCommand: string }>('settings.write', {
  words: [],
  // Each caller sends a whole Settings; only its shape as an object is checked here.
  input: ({ settings }) => (isRecord(settings)
    ? { settings: settings as Settings }
    : { refused: 'the settings were not ones the app could read' }),
  async run(ports, { settings }) {
    // Panes already running keep the shell they started with. Nothing here kills one: there are
    // long-running jobs in them, and a settings change is not a reason to lose one.
    const shellCommand = ports.pickShell(settings);
    ports.keep(settings, shellCommand);
    // Kept, not saved: the change holds in this run, and the refusal says why it will not survive one.
    const refusal = ports.writeFile(settings);
    if (refusal !== undefined) return { refused: `${refusal.refused}; the change holds until the file changes or the app restarts` };
    return { output: 'settings saved', shellCommand };
  },
});
