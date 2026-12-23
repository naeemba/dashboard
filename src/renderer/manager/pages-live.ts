import type { Board } from '../../shared/board/board';
import { milestoneCounts } from '../../shared/board/milestones';
import { PULL_REQUEST_WORDS, type PullRequestShown } from '../../shared/board/pull-request-status';
import { failedEnding } from '../../shared/jobs/job-result';
import type { ListedJob } from '../../shared/jobs/listed-job';
import { budgetLine, type BudgetReading } from '../../shared/manager/budget-line';
import type { ManagerRow } from '../../shared/manager/manager';
import { isWorker } from '../../shared/panes/terminals';
import { localDate } from '../chat/chat-stamp';
import { openPullRequests } from './fleet-row';
import type { PageLive } from '../../shared/pages/page-live';

// What a page's live blocks and `$` variables are drawn from: the manager's own reads, as its list
// and status line read them, gathered on each draw (docs/manager/README.md#pages).

export type LiveBoard = { project: string; board: Board; pullRequests: Readonly<Record<string, PullRequestShown>> };

export type LiveReads = {
  rows: readonly ManagerRow[];
  boards: readonly LiveBoard[];
  budget: BudgetReading | undefined;
  jobs: readonly ListedJob[];
  now: number;
};

export function pageLive(reads: LiveReads): PageLive {
  const usage = budgetLine(reads.budget, reads.now);
  const running = reads.jobs.filter((job) => job.state === 'running');
  return {
    today: localDate(new Date(reads.now)),
    milestone(name, project) {
      let done = 0;
      let total = 0;
      for (const entry of reads.boards) {
        if (project !== undefined && entry.project !== project) continue;
        const counts = milestoneCounts(entry.board, { kind: 'named', name });
        done += counts.done.length;
        total += counts.counted.length;
      }
      return total === 0 ? null : { name: project === undefined ? name : `${project} ${name}`, done, total };
    },
    usage: { used: usage.used, text: usage.text },
    workers: reads.rows.flatMap((row) => row.panes
      .filter((pane) => isWorker(pane.index))
      .map((pane) => ({ project: row.name, name: pane.name, state: pane.state }))),
    // The overview's own list of them, so the two never count a different set.
    pullRequests: reads.boards.flatMap((entry) => openPullRequests(entry.board, entry.pullRequests).map((pull) => ({
      project: entry.project, number: pull.number, title: pull.title,
      status: pull.status === null ? 'open' : PULL_REQUEST_WORDS[pull.status], failing: pull.status === 'failed',
    }))),
    jobs: {
      running: running.length,
      queued: reads.jobs.filter((job) => job.state === 'queued').length,
      failed: reads.jobs.filter((job) => job.ended !== null && failedEnding(job.ended)).length,
      commands: running.map((job) => job.command),
    },
  };
}
