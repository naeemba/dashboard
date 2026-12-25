import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { existingProjects, readRecentPaths, RECENTS_FILE } from '../app/projects';
import { appUserDataFolder } from '../command/app-address';

// The folders the app has opened, the newest first and each still there, for `project init` to start
// from and a name to be found among while there is no projects.yaml. They are a file in the app's
// userData folder (app-address.ts says which), read with the app closed too. Every open project
// is in it, however long ago it was opened (withRecentPath): no command can read the records the layout
// is in (records-decision-7). Null when the folder does not exist: the app has never run as this user.
export type KnownFolders = string[] | null;

export function knownFolders(): KnownFolders {
  const userData = appUserDataFolder();
  if (!existsSync(userData)) return null;
  return existingProjects(readRecentPaths(join(userData, RECENTS_FILE))).map((project) => project.path);
}
