import type { Board } from '../../shared/board/board';
import { milestoneStatus } from '../../shared/board/milestones';
import { PULL_REQUEST_WORDS, type PullRequestShown } from '../../shared/board/pull-request-status';
import { failedEnding } from '../../shared/jobs/job-result';
import type { ListedJob } from '../../shared/jobs/listed-job';
import { budgetLine, type BudgetReading } from '../../shared/manager/budget-line';
import type { ManagerRow } from '../../shared/manager/manager';
import { MAIN_INDEX } from '../../shared/panes/terminals';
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

const NO_WAITING = { reviewing: new Set<string>(), asking: new Set<string>(), failing: new Set<string>() };

// YYYY-MM-DD in local time, the day a person reads off their own calendar.
export function localDay(now: number): string {
  const day = new Date(now);
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
}

export function pageLive(reads: LiveReads): PageLive {
  const usage = budgetLine(reads.budget, reads.now);
  return {
    today: localDay(reads.now),
    milestone(name, project) {
      const boards = reads.boards.filter((entry) => project === undefined || entry.project === project);
      const counts = boards.map((entry) => milestoneStatus(entry.board, { kind: 'named', name }, NO_WAITING));
      const total = counts.reduce((sum, each) => sum + each.total, 0);
      if (total === 0) return null;
      return { name: project === undefined ? name : `${project} ${name}`, done: counts.reduce((sum, each) => sum + each.done, 0), total };
    },
    usage: { used: usage.used, text: usage.text },
    workers: reads.rows.flatMap((row) => row.panes
      .filter((pane) => pane.index !== MAIN_INDEX)
      .map((pane) => ({ project: row.name, name: pane.name, state: pane.state }))),
    pullRequests: reads.boards.flatMap((entry) => entry.board.columns.flatMap((column) => column.cards).flatMap((card) => {
      const status = entry.pullRequests[card.id]?.status ?? null;
      if (card.pullRequest === undefined || status === 'merged') return [];
      return [{ project: entry.project, number: card.pullRequest, title: card.title, status: status === null ? 'open' : PULL_REQUEST_WORDS[status], failing: status === 'failed' }];
    })),
    jobs: {
      running: reads.jobs.filter((job) => job.state === 'running').length,
      queued: reads.jobs.filter((job) => job.state === 'queued').length,
      failed: reads.jobs.filter((job) => job.ended !== null && failedEnding(job.ended)).length,
      commands: reads.jobs.filter((job) => job.state === 'running').map((job) => job.command),
    },
  };
}
