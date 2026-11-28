import { describe, expect, it } from 'vitest';
import { callsOf } from '../testing/source-files';

// The answer itself is tested through its wiring, in slot-panes.test.ts. This pins who asks the
// narrower question: a door that refuses on the card's recorded pane alone lets a second agent start
// beside one `pane run --in` put in the worktree, which is the bug agentAtWorkIn ended.
describe('the recorded-pane question', () => {
  it('is asked only by the review sweep\'s agentWorksIn and the pane exit log, never by a door', () => {
    expect(callsOf('agentRunsIn(')).toEqual({ 'src/main/main.ts': 1, 'src/main/panes/slot-panes.ts': 2 });
  });
});
