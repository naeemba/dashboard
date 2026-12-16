import { app, autoUpdater } from 'electron';
import { existsSync, rmSync, statSync, unwatchFile, watchFile } from 'node:fs';
import path from 'node:path';
import type { LogDraft } from '../../../shared/app/log-entry';
import type { Release, UpdateState, UpdateView } from '../../../shared/app/update';
import type { Channels } from '../../app/channels';
import type { HostReplace } from '../../panes/pane-host-client';
import { clearQuarantine, download, swapInto, unpack, verifyStaged } from '../../update/install';
import { assetFor, CHECK_EVERY_MS, installFolder, LATEST_RELEASE_URL, releaseFolderUrl, stagingFolder, updateRefusal } from '../../update/release';
import { bind, isRefused, registerActions } from '../action';
import { scheduledCheck, updateCheck } from './check';
import { updateDownload } from './download';
import { updateInstall } from './install';
import { updateRebuilt } from './rebuilt';
import { updateRestart } from './restart';
import { updateTerminals } from './terminals';

// Main's wiring for the update actions: the state they move, this platform's stage, swap and restart,
// and the check on launch and every six hours. Out of main.ts, which is over its 600-line ceiling.
// Every decision is in release.ts and the actions. update.install runs the restart's swap and relaunch
// from the window's beforeQuit, once the quit question has been answered Quit, and forgets it otherwise.

type UpdateMain = {
  table: Channels;
  // The local window only: a joined screen has its own app, and its own update (remote-protocol.ts).
  send(channel: string, view: UpdateView): void;
  running: string;
  // The settings row: whether the schedule asks GitHub at all. The dialog's check asks anyway.
  enabled(): boolean;
  log(draft: LogDraft): void;
  // The pane host of an older build, kept for its shells (panes-decision-3).
  terminals: { older(): boolean; replace(): Promise<HostReplace> };
  // The quit's own steps, run without the question, for update.rebuilt's restart.
  quitUnasked(): void;
};

// A stalled GitHub costs the check, not a dialog that says "Checking" until it is closed.
const CHECK_TIMEOUT_MS = 15_000;
// How often the install is looked at for a build put over it. A rebuild's own steps after its swap take
// longer than this, but they are only its tidying (scripts/rebuild.sh).
const INSTALL_POLL_MS = 3_000;

const inode = (folder: string): number | null => statSync(folder, { throwIfNoEntry: false })?.ino ?? null;

// The packaged app's install watched for a build put over it, which restarts the app onto it
// (update.rebuilt); a development run has no install. Returns what stops the watch: the restart's own
// quit, and a quit that installs an update, which replaces the install too and relaunches by itself.
function watchInstall(quitUnasked: () => void): () => void {
  const resources = process.resourcesPath;
  const launched = app.isPackaged ? inode(resources) : null;
  if (launched === null) return () => undefined;
  const stop = (): void => unwatchFile(resources);
  const restart = (): void => {
    stop();
    app.relaunch();
    quitUnasked();
  };
  const rebuilt = bind(updateRebuilt, { launched, installed: () => inode(resources), restart });
  watchFile(resources, { interval: INSTALL_POLL_MS, persistent: false }, () => void rebuilt.call({}));
  return stop;
}

type Installer = {
  stage(release: Release): Promise<void>;
  verify(release: Release): Promise<void>;
  swap(release: Release): Promise<void>;
  // Inside a quit already under way.
  relaunch(): void;
};

// For the window: what a confirmed quit runs, and what a cancelled one forgets. `pushView` tells the
// window the view again, for the pane host to call when its terminals' version may have changed.
type UpdateQuit = { beforeQuit(): Promise<void>; quitCancelled(): void; pushView(): void };

async function latest(): Promise<unknown> {
  const response = await fetch(LATEST_RELEASE_URL, {
    headers: { accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(CHECK_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
  return response.json();
}

// Windows: Squirrel's Update.exe, the one Electron's autoUpdater drives, pointed at the release's own
// download folder, where release.yml uploads RELEASES and the nupkg. It checks the package itself, and
// installs it on the restart.
const squirrel: Installer = {
  stage(release) {
    const releases = assetFor(release, 'win32', process.arch);
    if (isRefused(releases)) return Promise.reject(new Error(releases.refused));
    return new Promise((resolve, reject) => {
      const done = (): void => {
        autoUpdater.off('update-downloaded', downloaded);
        autoUpdater.off('error', failed);
        autoUpdater.off('update-not-available', missing);
      };
      const downloaded = (): void => { done(); resolve(); };
      const failed = (error: Error): void => { done(); reject(error); };
      const missing = (): void => { done(); reject(new Error(`Squirrel found no package in v${release.version}`)); };
      autoUpdater.on('update-downloaded', downloaded);
      autoUpdater.on('error', failed);
      autoUpdater.on('update-not-available', missing);
      autoUpdater.setFeedURL({ url: releaseFolderUrl(releases) });
      autoUpdater.checkForUpdates();
    });
  },
  verify: async () => undefined,
  swap: async () => undefined,
  relaunch: () => autoUpdater.quitAndInstall(),
};

// Linux and macOS: the zip into the user data folder, unpacked beside the install, the zip then
// deleted, and swapped in on the restart. `installed` is already known to be an install.
function zipInstaller(installed: string): Installer {
  const staging = stagingFolder(installed);
  // Where the stage left the unpacked app, for the swap.
  let staged = '';
  return {
    async stage(release) {
      const asset = assetFor(release, process.platform, process.arch);
      if (isRefused(asset)) throw new Error(asset.refused);
      const zip = await download(asset, path.join(app.getPath('userData'), 'updates'));
      try {
        staged = await unpack(zip, staging, process.platform);
      } finally {
        rmSync(zip, { force: true });
      }
    },
    verify: (release) => verifyStaged(staged, installed, release.version, process.platform),
    async swap(release) {
      await swapInto(staged, installed, staging, release.version, process.platform);
      if (process.platform === 'darwin') await clearQuarantine(installed);
    },
    relaunch: () => app.relaunch(),
  };
}

export function updateActions(main: UpdateMain): UpdateQuit {
  let state: UpdateState = { kind: 'none' };
  const view = (): UpdateView => ({ ...state, olderTerminals: main.terminals.older() });
  const pushView = (): void => main.send('update:change', view());
  const ports = {
    state: () => state,
    set(next: UpdateState) { state = next; pushView(); },
  };
  const installed = installFolder(process.platform, process.execPath, app.isPackaged, existsSync);
  const installer = process.platform === 'win32' ? squirrel : isRefused(installed) ? null : zipInstaller(installed);
  const refusal = (release: Release) => updateRefusal(installed, release, process.platform, process.arch);
  // The release Restart was picked for, until the quit question is answered.
  let armed: Release | null = null;
  // A machine with no installer is refused by the check, so these never run there.
  const unreachable = (): never => { throw new Error('this machine cannot install a release'); };
  const check = bind(updateCheck, { ...ports, latest, running: main.running, refusal });
  const downloadAction = bind(updateDownload, { ...ports, stage: (release) => (installer ?? unreachable()).stage(release) });
  const restart = bind(updateRestart, {
    ...ports,
    verify: (release) => (installer ?? unreachable()).verify(release),
    quit(release) {
      armed = release;
      app.quit();
    },
  });
  const terminals = bind(updateTerminals, main.terminals);
  registerActions(main.table, [check, downloadAction, restart, terminals]);
  main.table.handle('update:read', view);
  const scheduled = scheduledCheck(main.enabled, () => check.call({}), (message) => main.log({ level: 'warn', kind: 'app', message }));
  scheduled();
  setInterval(scheduled, CHECK_EVERY_MS);
  const install = bind(updateInstall, {
    armed: () => armed,
    disarm() { armed = null; },
    swap: (release) => (installer ?? unreachable()).swap(release),
    relaunch: () => (installer ?? unreachable()).relaunch(),
    log: main.log,
  });
  const stopWatching = watchInstall(main.quitUnasked);
  return {
    beforeQuit: async () => {
      stopWatching();
      await install.call({ quit: true });
    },
    quitCancelled: () => { void install.call({ quit: false }); },
    pushView,
  };
}
