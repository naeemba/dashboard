import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { dashboardPath, DASHBOARD_FOLDER_NAME } from '../app/dashboard-folder';
import { readTextInside, statsOf } from '../sandbox/ordinary-file';

// A project's standing worker brief: the rules its main would otherwise retype into every brief. On
// pragma main typed the same zsh, pnpm, job queue and codegraph rules into 16 briefs by hand, and
// left the job queue out of 3 and the codegraph line out of 9 (workers-decision-24). A file the
// person edits, read from the project's own checkout at each start, so an edit reaches the next worker.
const WORKER_BRIEF_FILE = 'worker-brief.md';
export const WORKER_BRIEF_PATH = `${DASHBOARD_FOLDER_NAME}/${WORKER_BRIEF_FILE}`;

// A file of the project's .dashboard folder, read from its checkout, under `heading`: '' when it is
// missing or blank, the usual case, since most projects have neither. An agent can write that folder, and
// what is read here goes to another agent: a link to a key of the person's, hidden from both, is not followed.
// A file that is there and not taken is said, or a project's rules would be gone without a word.
const LONGEST_FILE = 256 * 1024;
const NOT_READ = '(The app could not read it. It takes a file of up to 256 KB, and follows a link only inside the project, and none in a'
  + ' project that holds keys of the person, such as the home folder. Say so in your report.)';
function projectFile(projectPath: string, file: string, heading: string): string {
  const place = dashboardPath(projectPath, file);
  if (statsOf(place) === undefined) return '';
  const text = (textOf(projectPath, place) ?? NOT_READ).trim();
  return text === '' ? '' : `${heading} ${DASHBOARD_FOLDER_NAME}/${file} in ${projectPath}:\n${text}`;
}
function textOf(projectPath: string, place: string): string | null {
  try {
    return readTextInside(projectPath, place, LONGEST_FILE);
  } catch {
    return null;
  }
}

export const projectBrief = (projectPath: string) => projectFile(projectPath, WORKER_BRIEF_FILE, "This project's standing brief, from");

// How a project's app runs in one of its worktrees: what to copy into it, the start command on the
// pane's $PORT, how to get a signed-in tab. ledger-cli-ui's worktrees have no .env, database or
// session, and three sessions built a stack by hand in about 200 tool calls (ship-decision-11). Handed
// to a card's worker and its review in their prompts, not to every worker: most never run the app.
const PREVIEW_RECIPE_FILE = 'preview.md';

// How long a recipe may run in a prompt. It rides the command line beside the card brief, already cut at
// BRIEF_LIMIT, under PowerShell's 32,767 characters: a long preview.md would fail every ship on Windows.
export const RECIPE_LIMIT = 6_000;

export function previewRecipe(projectPath: string): string {
  const recipe = projectFile(
    projectPath, PREVIEW_RECIPE_FILE,
    'To see the change running, here or in a browser, run the app by its preview recipe, on your own $PORT, from',
  );
  return cutAtLastLine(recipe, RECIPE_LIMIT, `\n(cut at ${RECIPE_LIMIT} characters: read the rest in ${dashboardPath(projectPath, PREVIEW_RECIPE_FILE)})`);
}

// `text` past `limit` ends at the last whole line that fits, then `tail`, saying where the rest is.
export function cutAtLastLine(text: string, limit: number, tail: string): string {
  if (text.length <= limit) return text;
  const kept = text.slice(0, limit - tail.length);
  return kept.slice(0, kept.lastIndexOf('\n')) + tail;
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
