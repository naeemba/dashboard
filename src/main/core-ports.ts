import type { Installer } from './actions/update/update-actions';
import type { HelperProcess } from './app/program-helper';
import type { MakeBrowserViews } from './browser/view-ports';
import type { Settings } from '../shared/settings/settings';

// What only a desktop app has, handed to core by main.ts, the caller that has it (app-rule-3).
export type CorePorts = {
  version: string;
  // The installed app, rather than a run from a checkout.
  packaged: boolean;
  paths: {
    home: string; userData: string; temporary: string;
    // The app's own files, `.vite/build` among them, and the folder an install unpacks them in.
    app: string; resources: string;
  };
  // The clock of what is wired here; what is only called from here still reads its own.
  now(): number;
  // Something that failed at a known cost, said on the bar now or once there is one (failure.ts).
  hold(message: string): void;
  // The launch cannot go on: say why, and exit.
  stopLaunch(title: string, detail: string): never;
  // This machine's own window, which may not be open yet or any more: each is then nothing.
  window: { send(channel: string, ...payload: unknown[]): void; raise(): void; recolour(settings: Settings): void };
  notify(title: string, body: string, clicked: () => void): void;
  openLink(url: string): void;
  // Null when the person chose none.
  chooseFolder(): Promise<string | null>;
  browser: { views: MakeBrowserViews; fetchFile(url: string): Promise<Response> };
  updates: { squirrel: Installer; relaunch(): void };
  // The process short programs are started from (run-file.ts); null while the app cannot start one.
  startProgramHelper(): HelperProcess | null;
  // The quit that asks its question first, and the one that has its answer.
  quit(): void;
  quitNow(): void;
};
