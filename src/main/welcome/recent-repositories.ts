import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import type { Repository } from '../../shared/welcome/welcome';
import { writtenPath } from '../projects/projects-first';

// The git repositories changed last, for the welcome screen's first project. Asynchronous and one folder
// at a time, so a slow disk holds up neither the window nor much else.

// Where people keep code, in the home folder. No Documents or Desktop: on a mac, looking in them raises a
// question from the system before the person has asked for anything.
const PLACES = ['', 'Code', 'code', 'Projects', 'projects', 'Workspace', 'workspace', 'Developer', 'dev', 'src', 'repos', 'Repos', 'git', 'Git', 'work', 'Work', 'Sites', 'source/repos'];
// Folders under a place, `~/Code/company/team/project` being the third. The home folder itself is looked
// at one deep only.
const DEPTH = 3;
const TIME_LIMIT_MS = 1500;
const SHOWN = 5;
const PASSED_OVER = new Set(['node_modules', 'Library', 'Applications', 'Documents', 'Desktop', 'Downloads', 'Pictures', 'Music', 'Movies', 'Videos', 'Public', 'AppData']);

// `isOpen`: a project already, which is left out before the list is cut.
export async function recentRepositories(home: string, isOpen: (folder: string) => boolean, now: () => number = Date.now, timeLimitMs = TIME_LIMIT_MS): Promise<Repository[]> {
  const until = now() + timeLimitMs;
  const found: Repository[] = [];
  const seen = new Set<string>();
  // Wide before deep: the time running out costs the folders furthest down.
  let level = PLACES.map((place) => ({ folder: path.join(home, place), depth: place === '' ? 1 : DEPTH }));
  while (level.length > 0) {
    const next: typeof level = [];
    for (const { folder, depth } of level) {
      if (now() > until) return newest(found);
      // `Code` and `code` are one folder on a mac.
      const identity = await identityOf(folder);
      if (identity === null || seen.has(identity)) continue;
      seen.add(identity);
      const entries = await readdir(folder, { withFileTypes: true }).catch(() => []);
      // A link is no directory here, so none is followed. A `.git` that is a file is a worktree or a submodule.
      const folders = entries.filter((entry) => entry.isDirectory()).map(({ name }) => name);
      if (folder !== home && folders.includes('.git')) {
        if (!isOpen(folder)) found.push({ name: path.basename(folder), path: folder, place: writtenPath(folder, home), changedAt: await changedAt(folder) });
        continue;
      }
      if (depth === 0) continue;
      for (const name of folders) if (!name.startsWith('.') && !PASSED_OVER.has(name)) next.push({ folder: path.join(folder, name), depth: depth - 1 });
    }
    level = next;
  }
  return newest(found);
}

const newest = (found: Repository[]): Repository[] => found.sort((one, other) => other.changedAt - one.changedAt).slice(0, SHOWN);

// `bigint`: a Windows id can be past what a plain number holds exactly, and two folders then round to one.
async function identityOf(folder: string): Promise<string | null> {
  const facts = await stat(folder, { bigint: true }).catch(() => null);
  return facts === null ? null : `${facts.dev}:${facts.ino}`;
}

// A commit, a switch and a staged file each write one of these.
async function changedAt(folder: string): Promise<number> {
  const times = await Promise.all(['HEAD', 'index', 'logs/HEAD'].map((name) => stat(path.join(folder, '.git', name)).then(({ mtimeMs }) => mtimeMs, () => 0)));
  return Math.max(...times);
}
