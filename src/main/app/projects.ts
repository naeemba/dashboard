import { readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, resolve } from 'node:path';
import { replaceFile } from './replace-file';
import type { Project } from '../../shared/app/bridge';
import { wholePath } from './whole-path';

export function isDirectory(path: string): boolean {
  return statSync(path, { throwIfNoEntry: false })?.isDirectory() ?? false;
}

// Resolve here so a picked folder and a stored recent compare equal: a trailing slash or a relative
// path must not turn one directory into two projects.
export function projectFromPath(path: string, directoryExists: (path: string) => boolean = isDirectory): Project {
  const directory = resolve(path);
  return { name: basename(directory), path: directory, missing: !directoryExists(directory) };
}

// A path the picker sends: a recent, a folder from the dialog, or one typed. `~` is the home of this
// machine, which is the host even for a remote screen. A relative path names no place on the host, and
// it and one that is not a folder are refused rather than opened as a dead page, since a typo would
// otherwise leave a tab nothing can run in.
export function pickedFolder(
  path: string, home: string = homedir(), directoryExists: (path: string) => boolean = isDirectory,
): { path: string } | { refused: string } {
  const whole = wholePath(path, home);
  if (whole === undefined) return { refused: `No folder at ${path}` };
  const project = projectFromPath(whole, directoryExists);
  return project.missing ? { refused: `No folder at ${project.path}` } : { path: project.path };
}

// The projects among these paths whose folder is still there, so neither the picker nor `project init`
// offers one that has gone away.
export function existingProjects(paths: readonly string[]): Project[] {
  return paths.map((entry) => projectFromPath(entry)).filter((project) => !project.missing);
}

// A pick fills an empty slot, and upgrades a dead page to the live one once its folder is back. It never
// overwrites a project that already works — including with a missing pick, which only happens if the
// folder is deleted between the dialog closing and the existence check.
export function replacesProject(existing: Project | undefined, picked: Project): boolean {
  return !existing || (existing.missing && !picked.missing);
}

// The recently opened projects, in the app's userData folder; main and `project init` both read it.
export const RECENTS_FILE = 'recents.json';

// How many recently opened projects are kept, beside the open ones.
const RECENT_LIMIT = 20;

// Most recent first, each path once. An open project stays past the limit: with no projects.yaml its
// name is found nowhere else (known-folders.ts).
export function withRecentPath(paths: readonly string[], projectPath: string, open: readonly string[]): string[] {
  return [...new Set([projectPath, ...paths, ...open])].filter((entry, index) => index < RECENT_LIMIT || open.includes(entry));
}

// The history is a convenience, not state to recover, reading and writing alike: a missing or damaged file
// just means no history yet, and a write that fails must not take down whatever the caller was doing.
export function readRecentPaths(file: string): string[] {
  try {
    const stored: unknown = JSON.parse(readFileSync(file, 'utf8'));
    return Array.isArray(stored) ? stored.filter((entry) => typeof entry === 'string') : [];
  } catch {
    return [];
  }
}

export function rememberRecentPath(file: string, projectPath: string, open: readonly string[]): void {
  try {
    replaceFile(file, JSON.stringify(withRecentPath(readRecentPaths(file), projectPath, open)));
  } catch {
    // No history entry this time.
  }
}
