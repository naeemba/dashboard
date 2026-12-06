// A merge GitHub refused because the base branch moved between the land's check and its merge. Board
// writes (comment, add, move) commit to the base all day, and none of them changes what CI tested, so
// a land merges again when everything the base gained since its check is under .dashboard/, and stops
// as before when anything else is (#515, #533).

import { DASHBOARD_FOLDER_NAME } from '../app/dashboard-folder';
import { type GitHubPorts, type ProgramAnswer, retried } from './gh-answer';

// How many times one land merges again after the base moved, and how long it waits first each time,
// so GitHub has worked out the pull request against the new base.
export const BASE_MOVED_TRIES = 3;
export const BASE_MOVED_WAIT_MS = 10_000;

export const baseMoved = (merged: ProgramAnswer) => !merged.ok && merged.output.includes('Base branch was modified');

// The words for the base's changes since `from`: GitHub's compare status (ahead, identical, behind or
// diverged) on the first line and a changed file a line after it.
// ponytail: compare lists at most 300 files; a base that gained more than that is read from the first 300.
const compareWords = (host: string, name: string, from: string, base: string) => ['api', '--hostname', host, `repos/${name}/compare/${from}...${encodeURIComponent(base)}`, '-q', '.status, .files[].filename'];

// Why a land must not merge again on a base that moved from `from`, or undefined when every file the
// base changed since is under .dashboard/. A base that was rewritten, or a compare gh could not
// answer, is a reason: nothing says what the merge would now take in.
export async function baseMovedPast(ports: GitHubPorts, place: { host: string; name: string }, from: string, base: string): Promise<string | undefined> {
  const compared = await retried(ports, compareWords(place.host, place.name, from, base));
  if (!compared.ok) return `${compared.output.trim()}\n\n${base} moved since the checks, and gh could not say what it gained`;
  const [status = '', ...files] = compared.output.split('\n').map((line) => line.trim()).filter((line) => line !== '');
  if (status !== 'ahead' && status !== 'identical') return `${base} was rewritten since the checks (${status || 'no answer'} of ${from})`;
  const outside = files.filter((file) => !file.startsWith(`${DASHBOARD_FOLDER_NAME}/`));
  return outside.length === 0 ? undefined : `${base} gained changes outside ${DASHBOARD_FOLDER_NAME}/ since the checks: ${outside.join(', ')}`;
}
