import { describe, expect, it } from 'vitest';
import { codeOf, sourceFiles } from '../testing/source-files';

// processes-rule-1: a process that runs as long as a pane or an agent starts in its systemd scope
// (scope-support.ts). The files that can start a process at all, by naming what starts one, each
// under the reason it may. A new file fails here: it starts through the scope, or it is a short call
// that ends before anyone would want it capped, and says so above its row. A card that moves a site
// behind the scope or removes it deletes its row; never add one without that reason.
const STARTS_PROCESSES = [
  // A pane's pty, its command built through the scope (pane-shells.ts).
  'src/main/panes/pane-shell.ts',
  // The pane and screen hosts themselves: one process for every pane, left where the app runs on
  // purpose; only what they start is scoped.
  'src/main/panes/pane-host-client.ts',
  // The scope check's two probes, daemon-reload and stopping a pane's scope at its close; each ends in
  // seconds.
  'src/main/processes/launch-scopes.ts',
  // The Agent SDK's Claude, its command put in its scope before it gets here.
  'src/main/processes/spawn-scoped.ts',
  // The app started from the `dashboard` command, which is the app, not an agent.
  'src/main/command/start-app.ts',
  // The app started again by its own restart on Linux, which is the app, not an agent.
  'src/main/update/relaunch.ts',
  // Git, nvim's remote calls, ps and lsof, an update's unpacking, the login shell's PATH, the systemd
  // user environment's SSH agent: each ends in seconds.
  'src/main/app/git.ts',
  'src/main/board/create-task-git-fixture.ts',
  'src/main/ship/worktree-scan.ts',
  'src/main/nvim/nvim-remote.ts',
  'src/main/panes/shell-directory-lookup.ts',
  'src/main/update/install.ts',
  'src/main/app/shell-path.ts',
  'src/main/app/ssh-agent.ts',
  // `dashboard mcp`'s tool calls, each the dashboard command run once with the tool's words; one ends
  // when the command does, as the same command in the session's Bash would.
  'src/main/command/mcp-program.ts',
  // The sandbox's thread: `ip` for the machine's addresses, and `true` to see that the sandbox starts.
  // The agent itself starts through the scope (start-in-sandbox.ts).
  'src/main/sandbox/sandbox-runtime-worker.mts',
  // The runner and its stand-in agents, for the tests.
  'src/main/runner/runner-fixture.ts',
  // Any agent asked what it has before a start, with no message, and stopped at its answer or after 30 seconds.
  'src/main/agents/profiles/agent-offer.ts',
  // The tests' look for bubblewrap.
  'src/main/sandbox/sandbox-fixture.ts',
  'src/main/door/door-fixture.ts',
  // Git's connection to a remote, `gh`, and git's questions about a repository, for an agent in the sandbox:
  // each ends with the command that asked for it, or with the agent.
  'src/main/door/run-outside.ts',
  // The real git and `gh` behind the helpers on an agent's path. They start in its sandbox, which is in its
  // scope.
  'src/main/door/real-git.ts',
  // The stand-in agent's `shell`, in the sandbox of the test that says it.
  'src/main/testing/stand-in-agent.ts',
];

// Any quoted mention, so a dynamic import, a require or double quotes cannot slip past.
// An `import type` is gone when the code runs, so it starts nothing.
const TYPE_IMPORT = /^import type [^;]*;/gm;
const STARTS = /['"](node:)?child_process['"]|['"]node-pty['"]/;

// spawn-scoped.ts takes any command shaped like a scoped one, so a file that imports it starts a
// process just as surely as one that names child_process. Each hands it the answer of scopes.scoped or
// retargeted; a new file is a row here, under the same reason.
const STARTS_THROUGH_SCOPE = [
  // The Agent SDK's Claude, retargeted into the scope main chose.
  'src/main/chat/claude-process.ts',
  // Any agent, inside the sandbox: retargeted into the scope its caller names.
  'src/main/sandbox/start-in-sandbox.ts',
];

const IMPORTS_SPAWN_SCOPED = /from ['"][./]*(processes\/)?spawn-scoped['"]/;

describe('what starts a process', () => {
  it('is only the files allowed to, each for its reason', () => {
    const starting = sourceFiles('src').filter((file) => STARTS.test(codeOf(file).replace(TYPE_IMPORT, '')));
    expect(starting.sort()).toEqual(STARTS_PROCESSES.sort());
  });

  it('through spawn-scoped is only the files allowed to', () => {
    const starting = sourceFiles('src').filter((file) => IMPORTS_SPAWN_SCOPED.test(codeOf(file)));
    expect(starting.sort()).toEqual(STARTS_THROUGH_SCOPE.sort());
  });
});
