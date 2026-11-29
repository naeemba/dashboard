import type { Refused } from '../../shared/app/bridge';

// The check every door that needs a page's project folder makes: an IPC handler, a session action, a
// `session` or `browser` command, a pane's spawn. A slot that is closed, or was never a page, has none.
// What a door does then is its own (a refusal, an empty answer, a session stopped, a socket in the temp
// folder); the check and the words a refusal says are this file's, so no door writes them out again.
// page-folder.test.ts fails on a door that reads the folder past it.

export const NO_PROJECT_FOLDER = 'the page has no project folder';

export function pageFolder(ports: { projectPath(slot: number): string | undefined }, slot: number): string | Refused {
  return ports.projectPath(slot) ?? { refused: NO_PROJECT_FOLDER };
}

// The same check for a door that needs the whole Project, its `missing` as well as its folder.
export function pageProject<P extends { path: string }>(ports: { project(slot: number): P | undefined }, slot: number): P | Refused {
  return ports.project(slot) ?? { refused: NO_PROJECT_FOLDER };
}
