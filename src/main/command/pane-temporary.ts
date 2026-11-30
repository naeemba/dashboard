import { createHash, randomUUID } from 'node:crypto';
import { mkdirSync, readdirSync, renameSync, rm } from 'node:fs';
import path from 'node:path';
import { cacheHome } from '../app/config-home';
import { orMissing } from '../app/missing-file';
import { paneOfKey } from '../panes/pane-host-protocol';

// Each pane's own temporary folder, on disk. On Linux /tmp is often a tmpfs: what is written there is
// memory charged to no pane's scope, so the memory caps never saw jest's 4.6G cache or node's 1.9G
// compile cache filling it (command-decision-15). Every pane, screen and main is handed TMPDIR, TMP and
// TEMP pointing here (leasedPaneEnvironment), each job and manager task a folder of its own, and the
// folder goes when what holds it does, so a cache lives as long as the work that built it.
//
// A folder is named for its holder's key, the one the pane host keeps a shell by (a pane's project and
// place, a job's jobKey), hashed so a socket made inside it stays under the 104-byte limit. The root
// is this copy's userData's own, so one copy's launch never sweeps another's.
//
// Removing is a rename out of the way, then a delete in the background: a cache can be gigabytes, and
// the pane taken again in the same breath gets a fresh folder under the same name.

export type TemporaryFolders = {
  // The folder of the holder with this pane host key, made now if it is missing, or null where panes
  // keep the platform's own.
  take(key: string): string | null;
  release(key: string): void;
  // Every pane of a project closing, its main among them.
  releaseProject(projectPath: string): void;
  // Removes every folder but those of the keys given and those taken since launch: what a crash left.
  prune(liveKeys: Iterable<string>): void;
};

const hashed = (text: string, length: number) => createHash('sha256').update(text).digest('hex').slice(0, length);
const projectPrefix = (projectPath: string) => `${hashed(projectPath, 10)}-`;
const folderName = (key: string) => {
  const { projectPath, index } = paneOfKey(key);
  return `${projectPrefix(projectPath)}${index}`;
};
const GONE = '.gone-';

// Where this copy's folders live, or null on Windows, whose temporary folder is on disk already. The
// platform's cache home: config-home.ts's cacheHome, ~/Library/Caches on macOS.
export function temporaryRoot(
  platform: NodeJS.Platform, environment: Readonly<Record<string, string | undefined>>, home: string, userData: string,
): string | null {
  if (platform === 'win32') return null;
  const caches = platform === 'darwin' ? path.join(home, 'Library', 'Caches') : cacheHome(environment, home);
  return path.join(caches, 'dashboard', 'tmp', hashed(userData, 8));
}

// The variables every tool reads for its temporary folder: TMPDIR off Windows, TEMP and TMP besides.
export function temporaryEnvironment(folder: string | null): Record<string, string> {
  return folder === null ? {} : { TMPDIR: folder, TMP: folder, TEMP: folder };
}

export function temporaryFolders(root: string | null): TemporaryFolders {
  if (root === null) return { take: () => null, release: () => undefined, releaseProject: () => undefined, prune: () => undefined };
  const takenThisRun = new Set<string>();
  const entries = (): string[] => orMissing(() => readdirSync(root)) ?? [];
  // A folder already gone is no failure, and one that will not move is left for the next launch.
  const remove = (name: string): void => {
    const gone = name.startsWith(GONE) ? name : `${GONE}${randomUUID()}`;
    try {
      if (gone !== name) renameSync(path.join(root, name), path.join(root, gone));
    } catch {
      return;
    }
    // A dying process may still write into it: retry what that interrupts rather than leave it till launch.
    rm(path.join(root, gone), { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }, () => undefined);
  };
  return {
    take(key) {
      const name = folderName(key);
      const folder = path.join(root, name);
      // A cache home that cannot be written leaves the process the temporary folder it inherits.
      try {
        mkdirSync(folder, { recursive: true, mode: 0o700 });
      } catch {
        return null;
      }
      takenThisRun.add(name);
      return folder;
    },
    release(key) {
      remove(folderName(key));
    },
    releaseProject(projectPath) {
      const prefix = projectPrefix(projectPath);
      for (const name of entries()) if (name.startsWith(prefix)) remove(name);
    },
    prune(liveKeys) {
      const live = new Set([...takenThisRun, ...[...liveKeys].map(folderName)]);
      for (const name of entries()) if (!live.has(name)) remove(name);
    },
  };
}
