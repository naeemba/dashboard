import Markdoc, { type RenderableTreeNode } from '@markdoc/markdoc';

const { Tag } = Markdoc;

// What the app knows on each draw, for `{% live %}` and the page's `$` variables. The renderer gathers
// it from the manager's own reads (pages-live.ts); a page check has none and uses NO_LIVE.

export const LIVE_SOURCES = ['milestone', 'usage', 'workers', 'prs', 'jobs'] as const;
export type LiveSource = typeof LIVE_SOURCES[number];

export type MilestoneLive = { name: string; done: number; total: number };
export type WorkerLive = { project: string; name: string; state: string };
// `status` in words, as the card's window says it.
export type PullRequestLive = { project: string; number: number | null; title: string; status: string; failing: boolean };

export type PageLive = {
  // YYYY-MM-DD, local: the day a reminder is compared with.
  today: string;
  // A milestone's cards, over every open project or the one named; null when no card has it.
  milestone(name: string, project: string | undefined): MilestoneLive | null;
  // The week's usage in percent, null with no reading, and the manager status line's words for it.
  usage: { used: number | null; text: string };
  workers: readonly WorkerLive[];
  pullRequests: readonly PullRequestLive[];
  jobs: { running: number; queued: number; failed: number; commands: readonly string[] };
};

export const NO_LIVE: PageLive = {
  today: '9999-12-31',
  milestone: () => null,
  usage: { used: null, text: 'no reading' },
  workers: [],
  pullRequests: [],
  jobs: { running: 0, queued: 0, failed: 0, commands: [] },
};

// The `$` variables a page may name: `$milestone.done`, `$usage.used`, `$workers.waiting` and so on.
// `milestone` is the page's first `{% live source="milestone" %}`, so a progress bar beside it can
// name its numbers. ponytail: one milestone per page as a variable; a second live milestone block
// still draws, only its numbers are not variables.
export function liveVariables(live: PageLive, milestone: MilestoneLive | null): Record<string, unknown> {
  return {
    today: live.today,
    // Null, not 0, for a milestone no card has: a bar over it reads `…`, not 0/100.
    milestone: milestone ?? { name: '', done: null, total: null },
    usage: { used: live.usage.used ?? 0, text: live.usage.text },
    workers: {
      total: live.workers.length,
      waiting: live.workers.filter((worker) => worker.state === 'waiting').length,
      exited: live.workers.filter((worker) => worker.state === 'exited').length,
    },
    prs: {
      open: live.pullRequests.length,
      failing: live.pullRequests.filter((pullRequest) => pullRequest.failing).length,
    },
    jobs: { running: live.jobs.running, queued: live.jobs.queued, failed: live.jobs.failed },
  };
}

export function progressTag(label: string, value: unknown, max: unknown, figure?: string): RenderableTreeNode {
  const known = typeof value === 'number' && typeof max === 'number' && max > 0;
  return new Tag('div', { class: 'page-progress' }, [
    new Tag('span', { class: 'page-progress-label' }, [label]),
    new Tag('progress', known ? { value: Math.min(value, max), max } : {}, []),
    new Tag('span', { class: 'page-progress-figure' }, [figure ?? (known ? `${value}/${max}` : '…')]),
  ]);
}

function list(rows: readonly string[], empty: string): RenderableTreeNode {
  if (rows.length === 0) return new Tag('p', { class: 'page-live-empty' }, [empty]);
  return new Tag('ul', { class: 'page-live-list' }, rows.map((row) => new Tag('li', {}, [row])));
}

// What one `{% live %}` block draws from what the app knows now.
export function liveBlock(live: PageLive, source: LiveSource, name: string | undefined, project: string | undefined): RenderableTreeNode {
  const block = (children: RenderableTreeNode[]) => new Tag('div', { class: `page-live page-live-${source}` }, children);
  switch (source) {
    case 'milestone': {
      const status = live.milestone(name ?? '', project);
      if (status === null) return block([new Tag('p', { class: 'page-live-empty' }, [`${name}: no card has this milestone`])]);
      return block([progressTag(status.name, status.done, status.total, `${status.done}/${status.total} done`)]);
    }
    case 'usage':
      return block([progressTag('This week', live.usage.used, 100, live.usage.text)]);
    case 'workers':
      return block([list(live.workers.map((worker) => `${worker.project} · ${worker.name} — ${worker.state}`), 'No worker is open.')]);
    case 'prs':
      return block([list(
        live.pullRequests.map((pullRequest) => `${pullRequest.number === null ? '' : `#${pullRequest.number} `}${pullRequest.title} (${pullRequest.project}) — ${pullRequest.status}`),
        'No pull request is open.',
      )]);
    case 'jobs':
      return block([
        new Tag('p', { class: 'page-live-summary' }, [`${live.jobs.running} running · ${live.jobs.queued} waiting · ${live.jobs.failed} failed`]),
        list(live.jobs.commands, 'No job is running.'),
      ]);
  }
}
