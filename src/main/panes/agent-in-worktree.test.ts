import { describe, expect, it } from 'vitest';
import { callsOf } from '../testing/source-files';

// The answer itself is tested through its wiring, in slot-panes.test.ts. This pins who asks the
// narrower question: a door that refuses on the card's recorded pane alone lets a second agent start
// beside one `pane run --in` put in the worktree, which is the bug agentAtWorkIn ended.
describe('the recorded-pane question', () => {
  it('is asked only by the review sweep\'s agentWorksIn and the pane exit log, never by a door', () => {
    expect(callsOf('agentRunsIn(')).toEqual({ 'src/main/core.ts': 1, 'src/main/panes/slot-panes.ts': 2 });
  });

  // Each door that starts an agent in a worktree that is already there: a ship, a review's start, a column's run,
  // `pane run --card` and `--in`, through worker-folder.ts and session-requests.ts's worktreeHeld, which
  // asks it and words the refusal. One that drops its call starts a second agent beside the first.
  it('is answered by the shared question at every door that starts an agent in a worktree', () => {
    expect(callsOf('ports.agentAtWorkIn(')).toEqual({ 'src/main/workers/session-requests.ts': 1 });
    expect(callsOf('ports.worktreeHeld(')).toEqual({ 'src/main/ship/ship-flow.ts': 1, 'src/main/ship/review-flow.ts': 1, 'src/main/columns/column-runs.ts': 2 });
    expect(callsOf(' = ledger.worktreeHeld(')).toEqual({ 'src/main/workers/worker-folder.ts': 1 });
    expect(callsOf(' : ledger.worktreeHeld(')).toEqual({ 'src/main/workers/worker-folder.ts': 1 });
  });
});
