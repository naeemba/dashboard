import { describe, expect, it } from 'vitest';
import { callsOf } from '../testing/source-files';

// actions-rule-1: a caller that changes state calls an action. These are the calls that do the work
// themselves, and every place each is made today. A new caller is a new count here and fails; a noun's
// card that moves a call behind its action lowers the count in the same change (docs/actions/inventory.md).
const BYPASSES: { call: string; allowed: Record<string, number> }[] = [
  // pane.dispatch's run: only the action and its wiring.
  { call: 'startPane(', allowed: { 'src/main/actions/pane/dispatch.ts': 2 } },
  // A worker screen starts only as pane.dispatch's screen half.
  { call: 'workerScreens.start', allowed: { 'src/main/core.ts': 1 } },
  // A resume is built only as pane.dispatch's worker arguments; none is typed into a shell.
  { call: "'--resume'", allowed: { 'src/main/workers/dispatch.ts': 1 } },
  { call: '--resume ${', allowed: {} },
  // A pane's shell spawned: only the pane actions' `spawn`.
  { call: 'panes.spawn', allowed: { 'src/main/core.ts': 1 } },
  // A pane dropped: the definition and its call in closeProjectSlot, project.close's `close`.
  { call: 'dropPane(', allowed: { 'src/main/core.ts': 2 } },
  // worktree.remove and worktree.make: only the actions and the remove's port. /create-task makes none:
  // its card goes up through publishBoard's scratch index (board-decision-5).
  { call: 'worktrees.remove', allowed: { 'src/main/core.ts': 1 } },
  // The sandbox tests' throwaway repository has worktrees of its own.
  { call: "'worktree', 'add'", allowed: { 'src/main/actions/worktree/make.ts': 2, 'src/main/sandbox/sandbox-fixture.ts': 1 } },
  // A push: a board edit onto the default branch only through publishBoard, which the `board` command,
  // the app's sync and /create-task share; the others are `pr wait` and `pr land`'s clean merge and the
  // create-task and sandbox tests' remotes, and an agent's own `git push`, which its git makes in the sandbox.
  { call: "'push'", allowed: { 'src/main/door/git-words.ts': 1, 'src/main/board/board-publish-git.ts': 1, 'src/main/board/create-task-git-fixture.ts': 1, 'src/main/command/pull-request-cli.ts': 1, 'src/main/sandbox/sandbox-fixture.ts': 1 } },
  // A pull request marked ready or a draft only through `pr ready`, which refuses a conflicting one; a
  // prompt that typed gh's own skipped that (new-crm #1353).
  { call: "'pr', 'ready'", allowed: { 'src/main/command/pull-request-write-cli.ts': 2 } },
  { call: 'gh pr ready ', allowed: {} },
  // settings.json: its definition, and settings.write's `writeFile` port.
  { call: 'writeSettings(', allowed: { 'src/main/core.ts': 1, 'src/main/settings/settings-store.ts': 1 } },
  // The channel behind Enter on an exited pane, pane.restart's door.
  { call: "'pty:restart'", allowed: { 'src/main/panes/pane-channels.ts': 1 } },
  // What the session actions do, handed to them as ports and called nowhere else: main's start, only
  // through session.start, a conversation's title, only through session.rename, which writes the
  // drawer's label with it, a row's move into Memory, only through session.remove,
  // and a worker's report kept on its row, only through session.report.
  { call: 'chats.start', allowed: {} },
  { call: 'chats.actionPorts', allowed: { 'src/main/runner/page-mains.ts': 1 } },
  { call: 'renameSession(', allowed: { 'src/main/actions/session/session-actions.ts': 1 } },
  { call: 'sessions.rename', allowed: { 'src/main/actions/session/session-actions.ts': 1 } },
  { call: 'sessions.remove', allowed: { 'src/main/actions/session/session-actions.ts': 1 } },
  { call: 'sessions.reported', allowed: { 'src/main/actions/session/session-actions.ts': 1 } },
  // What project.open, project.close and project.focus do, handed to them as ports and called nowhere
  // else: each definition, and landOnPane's one port.
  { call: 'placeProject(', allowed: { 'src/main/core.ts': 1 } },
  { call: 'closeProjectSlot(', allowed: { 'src/main/core.ts': 1 } },
  { call: 'landOnPane(', allowed: { 'src/main/core.ts': 1, 'src/main/panes/pane-channels.ts': 1 } },
  // The install swapped and the app restarted: the definition and update.install's ports, nowhere else,
  // and update.rebuilt's restart onto a build installed over the app.
  { call: 'swapInto(', allowed: { 'src/main/actions/update/update-actions.ts': 1, 'src/main/update/install.ts': 1 } },
  { call: 'app.relaunch(', allowed: { 'src/main/main.ts': 1 } },
  { call: 'relaunchDetached(', allowed: { 'src/main/main.ts': 1, 'src/main/update/relaunch.ts': 1 } },
  { call: 'quitAndInstall(', allowed: { 'src/main/electron/squirrel-installer.ts': 1 } },
  // A browser tab's view: made only by browser.open's port, and handed to nothing but the browser
  // actions' ports (browser-views.ts).
  { call: 'new WebContentsView(', allowed: { 'src/main/electron/browser-views.ts': 1 } },
];

describe('state changes that bypass an action', () => {
  it.each(BYPASSES)('$call is made only where it is today', ({ call, allowed }) => {
    expect(callsOf(call)).toEqual(allowed);
  });
});
