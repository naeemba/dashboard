import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { dashboardPath, DASHBOARD_FOLDER_NAME } from '../app/dashboard-folder';

// A project's standing worker brief: the rules its main would otherwise retype into every brief. On
// pragma main typed the same zsh, pnpm, job queue and codegraph rules into 16 briefs by hand, and
// left the job queue out of 3 and the codegraph line out of 9 (workers-decision-24). A file the
// person edits, read from the project's own checkout at each start, so an edit reaches the next worker.
const WORKER_BRIEF_FILE = 'worker-brief.md';
export const WORKER_BRIEF_PATH = `${DASHBOARD_FOLDER_NAME}/${WORKER_BRIEF_FILE}`;

function projectBrief(projectPath: string): string {
  try {
    const text = readFileSync(dashboardPath(projectPath, WORKER_BRIEF_FILE), 'utf8').trim();
    return text === '' ? '' : `This project's standing brief, from ${WORKER_BRIEF_PATH} in ${projectPath}:\n${text}`;
  } catch {
    // No file is the usual case: most projects have no brief.
    return '';
  }
}

const CODEGRAPH_INDEX = '.codegraph';

// A worktree has no codegraph index of its own; a worker there that read "skip codegraph when there is
// no .codegraph/" skipped it, though the project's checkout has one. The checkout itself has its own
// answer to both questions, so it is never told.
function codegraphLine(projectPath: string, directory: string): string {
  if (existsSync(join(directory, CODEGRAPH_INDEX)) || !existsSync(join(projectPath, CODEGRAPH_INDEX))) return '';
  return `This folder has no codegraph index, but the project's main checkout, ${projectPath}, has one: run codegraph`
    + ` from there (\`codegraph explore "<names>" -p "${projectPath}"\`, or the codegraph tool's projectPath), and read`
    + ' a file you changed here rather than trusting its answer for it.';
}

// What a worker in `directory` of the project at `projectPath` is told about the project itself, after
// the app's own rules: '' when there is nothing to say.
export function projectWorkerLines(projectPath: string, directory: string): string {
  return [codegraphLine(projectPath, directory), projectBrief(projectPath)].filter((line) => line !== '').map((line) => `\n${line}`).join('');
}
