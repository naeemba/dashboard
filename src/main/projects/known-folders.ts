import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { existingProjects, readRecentPaths, RECENTS_FILE } from '../app/projects';
import { readSession, SESSION_FILE } from '../app/session';
import { appUserDataFolder } from '../command/app-address';

// The folders the app had open at its last save and has opened, each one still there; null when the
// app's userData folder, where it keeps them, does not exist: the app has never run as this user.
export type KnownFolders = { open: string[]; recent: string[] } | null;

// The folders `project init` starts from, `project list` marks open and a name is found among while
// there is no projects.yaml: the projects open at the app's last save and the recent ones, each a
// folder that is still there. Both files are the app's own, in its userData folder (app-address.ts
// says which), which is not there until the app has run.
export function knownFolders(): KnownFolders {
  const userData = appUserDataFolder();
  if (!existsSync(userData)) return null;
  const stillThere = (paths: readonly string[]) => existingProjects(paths).map((project) => project.path);
  return {
    open: stillThere(readSession(join(userData, SESSION_FILE)).pages.map((page) => page.path)),
    recent: stillThere(readRecentPaths(join(userData, RECENTS_FILE))),
  };
}
