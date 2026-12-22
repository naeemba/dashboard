import { baseName } from '../../shared/app/base-name';
import { cancelledEnding, failedEnding, type JobResult } from '../../shared/jobs/job-result';
import type { ListedJob } from '../../shared/jobs/listed-job';

// A job on the Claude screen (docs/chat): the card a tool call that registered one draws, kept live from
// the queue's list, and the card the job's result draws once it is typed in. `gone` is a registered job
// the queue no longer lists, as in a conversation read back long after. `standing` is where it is in the
// queue or how it ended, `lines` the last lines its result carried, `waits` why a queued one waits.

export type JobState = 'waiting' | 'running' | 'passed' | 'failed' | 'cancelled' | 'gone';

export type JobCard = {
  id: string; state: JobState; command: string; folder: string; standing: string;
  lines: string[] | null; log: string | null; waits: string | null;
};

export const JOB_MARKS: Record<JobState, string> = { waiting: '◷', running: '✻', passed: '✓', failed: '✗', cancelled: '⊘', gone: '·' };

// How an ending reads as a mark: passed, cancelled (somebody's choice, drawn muted), or failed.
export const endedState = (ended: string): JobState => (failedEnding(ended) ? 'failed' : cancelledEnding(ended) ? 'cancelled' : 'passed');

// Where a listed job stands as its mark says it: the card's and the manager's queues screen's.
export function jobState(job: ListedJob): JobState {
  if (job.state === 'queued') return 'waiting';
  if (job.state === 'running') return 'running';
  return endedState(job.ended ?? '');
}

export function registeredCard(id: string, jobs: readonly ListedJob[]): JobCard {
  const job = jobs.find((each) => each.id === id);
  if (job === undefined) return { id, state: 'gone', command: id, folder: '', standing: 'no longer in the job list', lines: null, log: null, waits: null };
  const standing = job.state === 'queued' ? `queued ${job.place ?? ''}`.trim() : job.state === 'running' ? 'running' : job.ended ?? '';
  return { id, state: jobState(job), command: job.command, folder: baseName(job.folder), standing, lines: null, log: job.log, waits: job.waits };
}

export function resultCard(result: JobResult): JobCard {
  return {
    id: result.id, state: endedState(result.ended), command: result.command, folder: baseName(result.folder),
    standing: result.ended, lines: result.lines, log: result.log, waits: null,
  };
}
