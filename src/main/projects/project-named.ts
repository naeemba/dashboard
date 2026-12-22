import { homedir } from 'node:os';
import { basename } from 'node:path';
import { wholePath } from '../app/whole-path';
import { knownFolders, type KnownFolders } from './known-folders';
import { initialPaths, namedFolders } from './projects-first';
import { findProjects, projectsListed, readProjectsFile, type Project } from './projects-file';

// The one project a word names in ~/.dashboard/projects.yaml, for whatever opens or dispatches into a
// project by name. Only an exact name or aka counts, in any case: a fuzzy match is a guess, and a
// guess here starts work in the wrong checkout. A word that names none is refused with the projects
// it comes closest to, so the asker can pick one and say it again.
//
// With no file, the projects are the open and recent folders under the names `project init` would
// write them with, or their paths: a new install has no file until init runs, and its open projects
// are still there to be named. `known` is asked only then (projects-decision-2, projects-decision-4).

export type ProjectNamed = { ok: true; name: string; path: string } | { ok: false; message: string };

export function projectNamed(text: string | null, filePath: string, word: string, home: string, known: () => KnownFolders): ProjectNamed {
  const listed = projectsListed(text, filePath);
  if (!listed.ok) return text === null ? knownProjectNamed(known(), word, home) ?? listed : listed;
  const found = exactProject(listed.projects, word);
  if (found) {
    // The file's `path` is written by hand and kept as written; `~` is the home folder only here, where
    // a project is about to be opened from it. A relative path is refused: main would read it against
    // its own folder, which is not where anyone wrote it from.
    const folder = wholePath(found.path, home);
    if (folder === undefined) return { ok: false, message: `${found.name}'s path, ${found.path}, must start with / or ~` };
    return { ok: true, name: found.name, path: folder };
  }
  const near = findProjects(listed.projects, word).map((project) => project.name);
  return {
    ok: false,
    message: near.length > 0
      ? `no project is called ${word}; it could be ${near.join(', ')}`
      : `no project is called ${word}; ${filePath} has ${listed.projects.map((project) => project.name).join(', ') || 'none'}`,
  };
}

// The project whose name or aka is the word, in any case. readProjects refuses two projects sharing
// a name or aka in any case, so at most one is found. `project set` and `remove` match the same way.
export function exactProject(projects: readonly Project[], word: string): Project | undefined {
  const wanted = word.trim().toLowerCase();
  return projects.find((project) => [project.name, ...project.aka].some((each) => each.toLowerCase() === wanted));
}

// The open or recent folder the word names exactly, in any case, under init's name for it or by its
// path; undefined for none, or when the app has never run, so the missing file's refusal, naming init,
// is said. A folder name two folders share is refused: init's name for the first is that name, so
// either could be meant (projects-decision-4).
function knownProjectNamed(folders: KnownFolders, word: string, home: string): ProjectNamed | undefined {
  if (folders === null) return undefined;
  const paths = initialPaths(folders);
  const wanted = word.trim().toLowerCase();
  const sharing = [...new Set(paths)].filter((path) => basename(path).toLowerCase() === wanted);
  if (sharing.length > 1) {
    return { ok: false, message: `${word.trim()} is the folder name of more than one open or recent project: ${sharing.join(', ')}; name one by its path, or run "dashboard project init" and name it there` };
  }
  const whole = wholePath(word.trim(), home);
  const found = namedFolders(paths).find(({ name, path }) => name.toLowerCase() === wanted || path === whole);
  return found && { ok: true, ...found };
}

// projectNamed against the file on disk, this user's home folder and the folders the app knows: what
// main asks.
export function projectNamedInFile(word: string): ProjectNamed {
  const { text, filePath } = readProjectsFile();
  return projectNamed(text, filePath, word, homedir(), knownFolders);
}
