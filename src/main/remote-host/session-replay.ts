import type { OpenProjects, WorktreeList } from '../../shared/app/bridge';
import type { PaneScreenCopy } from '../panes/pane-screen-copy';
import type { UsageSnapshot } from '../../shared/usage/usage';

export type SessionState = {
  screenCopies: Map<string, PaneScreenCopy>;
  projects(): OpenProjects;
  worktrees(): WorktreeList;
  usage(): UsageSnapshot;
};

// What a screen is told when it arrives at this session: the projects, a start for every pane whose shell
// runs and then its recent output, which panes' shells have ended, the worktrees and the token usage.
// The start is for a reconnect: a pane that died and was started again while the screen was off the wire
// is still marked exited there, and pty:start is the only thing that clears it. A remote screen hears it on joining; the local window hears it on
// coming back from another host, because while it was away its own pushes were held back from it.
// Its own file so the client side can reach it without importing the host's electron wiring.
export function replaySession(held: SessionState, send: (channel: string, channelArguments: unknown[]) => void): void {
  send('projects:change', [held.projects()]);
  for (const [id, copy] of held.screenCopies) {
    if (copy.exitCode() === undefined) send('pty:start', [id]);
    const text = copy.replay();
    if (text !== '') send('pty:data', [id, text]);
  }
  for (const [id, copy] of held.screenCopies) {
    const code = copy.exitCode();
    if (code !== undefined) send('pty:exit', [id, code]);
  }
  send('worktree:change', [held.worktrees()]);
  send('usage:change', [held.usage()]);
}
