// A merge GitHub refused because the base branch moved between the land's read of it and its merge. Board
// writes (comment, add, move) commit to the base all day, and none of them changes what CI tested, so
// a land merges again when everything the base gained since that read is under .dashboard/, and stops
// as before when anything else is (#515, #533).

import { DASHBOARD_FOLDER_NAME, insideDashboardFolder } from '../app/dashboard-folder';
import { type GitHubPorts, lines, type ProgramAnswer, retried } from './gh-answer';

// How many times one land merges again after the base moved, and how long it waits first each time,
// so GitHub has worked out the pull request against the new base.
export const BASE_MOVED_TRIES = 3;
export const BASE_MOVED_WAIT_MS = 10_000;

export const baseMoved = (merged: ProgramAnswer) => !merged.ok && merged.output.includes('Base branch was modified');

// Why a land must not merge again on a base that moved from `from`, or undefined when every file the
// base changed since is under .dashboard/. A base that was rewritten, or a compare gh could not
// answer, is a reason: nothing says what the merge would now take in.
export async function baseMovedPast(ports: GitHubPorts, place: { host: string; name: string }, from: string, base: string): Promise<string | undefined> {
  // GitHub's compare status (ahead, identical, behind or diverged) on the first line, a changed file a line after it.
  // ponytail: compare lists at most 300 files; a base that gained more than that is read from the first 300.
  const compared = await retried(ports, ['api', '--hostname', place.host, `repos/${place.name}/compare/${from}...${encodeURIComponent(base)}`, '-q', '.status, .files[].filename']);
  if (!compared.ok) return `${compared.output.trim()}\n\n${base} moved since the land read it, and gh could not say what it gained`;
  const [status = '', ...files] = lines(compared.output);
  if (status !== 'ahead' && status !== 'identical') return `${base} was rewritten since the land read it (${status || 'no answer'} of ${from})`;
  const outside = files.filter((file) => !insideDashboardFolder(file));
  return outside.length === 0 ? undefined : `${base} gained changes outside ${DASHBOARD_FOLDER_NAME}/ since the land read it: ${outside.join(', ')}`;
}
