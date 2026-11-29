// Whether a pull request has already merged or closed, asked of the project's forge at every review
// start (review-flow.ts's `review`, which every door reaches). The card's column is no answer: it
// follows the pull request on the pull request sweep's next tick, and a review started in that window
// ran the whole loop at a merged pull request (new-crm #1353, 2026-11-29).

import { projectForge } from '../app/forge';
import type { runProgram } from '../app/git';

export type Ended = 'merged' | 'closed';

// gh's `{"state":"MERGED"}` or GitLab's `{"state":"merged"}`. Anything else, open or unreadable, is
// null: not knowing is the review going ahead, as reviewFinished does.
export function endedState(view: string): Ended | null {
  try {
    const state: unknown = (JSON.parse(view) as { state?: unknown } | null)?.state;
    const said = typeof state === 'string' ? state.toLowerCase() : '';
    return said === 'merged' || said === 'closed' ? said : null;
  } catch {
    return null;
  }
}

export async function pullRequestEnded(run: typeof runProgram, folder: string, pullRequest: number, timeout: number): Promise<Ended | null> {
  try {
    const gitlab = (await projectForge(folder, run)) === 'gitlab';
    const [program, words] = gitlab
      ? ['glab', ['api', `projects/:id/merge_requests/${pullRequest}`]]
      : ['gh', ['pr', 'view', String(pullRequest), '--json', 'state']];
    return endedState(await run(program, words, folder, { timeout }));
  } catch {
    return null;
  }
}
