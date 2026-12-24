import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { existingProjects, readRecentPaths, RECENTS_FILE } from '../app/projects';
import { appUserDataFolder } from '../command/app-address';

// The folders the app has open and has opened, each one still there; null when the app's userData
// folder does not exist: the app has never run as this user.
export type KnownFolders = { open: string[]; recent: string[] } | null;

// The folders `project init` starts from, `project list` marks open and a name is found among while
// there is no projects.yaml. The recent ones are a file in the app's userData folder (app-address.ts
// says which), read with the app closed too; every project opened goes to the front of it, so the open
// ones are in it as well. `open` is the running app's own answer, which only list needs: no command
// can read the records the layout is in (records-decision-7).
export function knownFolders(open: readonly string[] = []): KnownFolders {
  const userData = appUserDataFolder();
  if (!existsSync(userData)) return null;
  const stillThere = (paths: readonly string[]) => existingProjects(paths).map((project) => project.path);
  return {
    open: stillThere(open),
    recent: stillThere(readRecentPaths(join(userData, RECENTS_FILE))),
  };
}
