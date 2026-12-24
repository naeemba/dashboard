import { basename, sep } from 'node:path';
import { stringify } from 'yaml';

// `project init`: a first ~/.dashboard/projects.yaml written from the projects the app knows, the
// open ones first, then the recent ones, so the owner starts from a list rather than a blank file.
// Only name and path are filled; aka, site, about, deploy, bumpVersion, autoMerge, worktreeSetup, worktrees, agents and features are the owner's to add. Writing the file,
// and never over one that is there, is project-program.ts's job.

const HEADER = `# Every project the manager can be asked about. Written by \`dashboard project init\` from the
# open and recent projects; edit it by hand or with \`dashboard project set\`. name and path are
# required. Each project also takes:
#   aka: [other, names]
#   site: https://example.com
#   about: one line saying what it is
#   deploy:
#     - name: server
#       role: production
#       address: https://example.com
#   bumpVersion: true   # a shipped card bumps the version; off when left out
#   autoMerge: true     # a review merges its pull request; settings review.autoMerge when left out
#   worktreeSetup: pnpm install --prefer-offline   # runs in each worktree the app makes, for its install
#   worktrees: .worktrees   # where the app makes worktrees; <project>.worktrees beside it when left out
#   agents:             # an agent's scope caps on Linux; settings.json's agents for any left out
#     memoryMaxGigabytes: 6
#     tasksMax: 2048
#   features:           # a feature on or off in this project; settings.json's features when left out
#     browser: false
`;

// A path under home is written from ~/, the way a person would write it, with / between the parts on
// every platform: wholePath reads only `~/`, so `~\Workspace` written on Windows would never read back.
export function writtenPath(path: string, home: string): string {
  if (path === home) return '~';
  if (!path.startsWith(home + sep)) return path;
  return `~/${path.slice(home.length + 1).split(sep).join('/')}`;
}

// The name a folder goes by: its last segment, or the whole path for a root.
export function folderName(folder: string): string {
  return basename(folder) || folder;
}

// The folder's name, or with -2, -3 after it when a word in `taken` (lowercased) already has it:
// readProjects refuses one word naming two projects. The name is added to `taken`.
export function uniqueName(folder: string, taken: Set<string>): string {
  const base = folderName(folder);
  let name = base;
  for (let count = 2; taken.has(name.toLowerCase()); count += 1) name = `${base}-${count}`;
  taken.add(name.toLowerCase());
  return name;
}

// The order init lists the known folders in: the open ones first, then the recent ones.
export function initialPaths(folders: { open: string[]; recent: string[] }): string[] {
  return [...folders.open, ...folders.recent];
}

// Each folder once, in the order given, each under a name of its own: the names init writes, and the
// ones a project is found by while there is no file to write them in.
export function namedFolders(folders: readonly string[]): { name: string; path: string }[] {
  const taken = new Set<string>();
  return [...new Set(folders)].map((path) => ({ name: uniqueName(path, taken), path }));
}

// Each path once, in the order given, each under a name of its own.
export function firstProjectsFile(paths: readonly string[], home: string): { file: string; count: number } {
  const projects = namedFolders(paths).map(({ name, path }) => ({ name, path: writtenPath(path, home) }));
  // stringify([]) is "[]", not an empty list of entries.
  return { file: projects.length === 0 ? HEADER : HEADER + stringify(projects), count: projects.length };
}
