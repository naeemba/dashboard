import type { ListedJob } from '../../shared/jobs/listed-job';
import { counted, type QueueStanding } from '../../shared/workers/worker-roster';
import { queuesScreen, type QueuesRow } from './queues';

// The status line's expandable row (docs/manager): what the queues section lists that is still live,
// the pane starts waiting and the jobs running or waiting, each saying why it waits. Finished jobs,
// a job's log and the withdraw key stay the queues section's.

export type QueueFold = { summary: string; rows: QueuesRow[] };

// A waiting job's second line names what it waits on; the queues section keeps that for the selected
// row's detail, which this row has none of.
const withWait = (row: QueuesRow): QueuesRow =>
  row.target.kind === 'job' && row.target.job.state === 'queued' && row.target.job.waits !== null
    ? { ...row, meta: [row.meta, `waits: ${row.target.job.waits}`].filter(Boolean).join(' · ') }
    : row;

// `summary` is '' when nothing waits or runs, and the row is then not drawn.
export function queueFold(standing: QueueStanding, jobs: readonly ListedJob[], now: number): QueueFold {
  const screen = queuesScreen(standing, jobs, now);
  const live = [...screen.starts, ...screen.jobs.filter((group) => group.heading !== 'Finished')];
  const running = jobs.filter((job) => job.state === 'running').length;
  const queued = jobs.filter((job) => job.state === 'queued').length;
  const summary = [
    standing.entries.length > 0 ? `${counted(standing.entries.length, 'start')} waiting` : '',
    running > 0 ? `${counted(running, 'job')} running` : '',
    queued > 0 ? `${counted(queued, 'job')} waiting` : '',
  ].filter(Boolean).join(' · ');
  return { summary, rows: live.flatMap((group) => group.rows).map(withWait) };
}
