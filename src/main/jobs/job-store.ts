import { isRecord } from '../../shared/app/is-record';
import { isFilledText } from '../actions/input';
import { readText } from '../app/missing-file';
import { replaceFile } from '../app/replace-file';
import type { Job, JobAsker } from './jobs';

// jobs.json in the app's user data, beside pane-queue.json: the job queue, written on every change, so a
// restart keeps what waits and what runs, and a job's result still reaches its pane after one. Read
// once at launch. Written private: a job's environment is the asking call's, tokens and all.

export type SavedJobs = { next: number; jobs: readonly Job[] };

export const JOBS_FILE = 'jobs.json';

const isState = (value: unknown): value is Job['state'] => value === 'queued' || value === 'running' || value === 'done';

function asker(stored: unknown): JobAsker[] {
  if (!isRecord(stored) || !isFilledText(stored.pane) || !isFilledText(stored.paneProject)) return [];
  return [{ pane: stored.pane, paneProject: stored.paneProject, gone: stored.gone === true }];
}

// A record's text values, an environment as the command sent it or the file kept it.
export function textValues(stored: Record<string, unknown>): Record<string, string> {
  return Object.fromEntries(Object.entries(stored).filter((entry): entry is [string, string] => typeof entry[1] === 'string'));
}

const optionalText = (value: unknown) => (typeof value === 'string' ? value : undefined);

// A stored job, or none for one that does not read: the queue goes on without it.
function job(stored: unknown): Job[] {
  if (!isRecord(stored)) return [];
  const { id, command, folder, worktree, queuedAt, log, state } = stored;
  const askers = Array.isArray(stored.askers) ? stored.askers.flatMap(asker) : [];
  const variables = isRecord(stored.environment) ? textValues(stored.environment) : null;
  if (!isFilledText(id) || !isFilledText(command) || !isFilledText(folder) || !isFilledText(worktree) || !isFilledText(queuedAt) || !isFilledText(log)) return [];
  if (!isState(state) || askers.length === 0 || variables === null) return [];
  const exitCode = stored.exitCode === null || typeof stored.exitCode === 'number' ? stored.exitCode : undefined;
  const unit = stored.unit === null || typeof stored.unit === 'string' ? stored.unit : undefined;
  return [{
    id, command, folder, worktree, environment: variables, askers, queuedAt, log, state,
    startedAt: optionalText(stored.startedAt), endedAt: optionalText(stored.endedAt), unit, exitCode,
    cancelledBy: optionalText(stored.cancelledBy), failure: optionalText(stored.failure),
    ceilingMinutes: typeof stored.ceilingMinutes === 'number' ? stored.ceilingMinutes : undefined,
  }];
}

// The file's queue, a job that does not read left out. No file, or one that does not parse, is an empty
// queue, as on a first launch.
export function parseJobs(stored: unknown): SavedJobs {
  if (!isRecord(stored)) return { next: 1, jobs: [] };
  const next = typeof stored.next === 'number' && Number.isInteger(stored.next) && stored.next >= 1 ? stored.next : 1;
  return { next, jobs: Array.isArray(stored.jobs) ? stored.jobs.flatMap(job) : [] };
}

export function readJobs(file: string): SavedJobs {
  try {
    return parseJobs(JSON.parse(readText(file) ?? 'null'));
  } catch {
    return { next: 1, jobs: [] };
  }
}

export function writeJobs(file: string, saved: SavedJobs): void {
  replaceFile(file, `${JSON.stringify(saved, null, 2)}\n`, 0o600);
}
