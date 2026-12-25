import { autoUpdater } from 'electron';
import { isRefused } from '../actions/action';
import type { Installer } from '../actions/update/update-actions';
import { assetFor, releaseFolderUrl } from '../update/release';

// Windows: Squirrel's Update.exe, the one Electron's autoUpdater drives, pointed at the release's own
// download folder, where release.yml uploads RELEASES and the nupkg. It checks the package itself, and
// installs it on the restart.
export const squirrel: Installer = {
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
