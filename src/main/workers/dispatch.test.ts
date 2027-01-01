import { CLOCK_HOOKS } from './stall';
import { NO_CHOICE } from '../../shared/workers/worker-choice';
import { describe, expect, it } from 'vitest';
import {
  appSessionSettings, mainPrompt, mainSessionName, workerArguments, workerResumeArguments, workerSessionName, workerSettings,
  workerInstructions,
} from './dispatch';
import { HEAVY_RUNS, LONGEST_BASH_MS } from '../jobs/job-cli';
import { NO_KNOWN_CHECKS } from '../jobs/known-checks';
import { temporaryFolder } from '../testing/temporary-folder';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { WORKER_BROWSER_RULE } from './browser-brief';
import { PASTE_BLOCKS_RULE } from '../../shared/chat/chat-paste';
import { DIAGRAM_RULE } from '../chat/diagram-rule';
import { HOOK_VERBS, SESSION_USAGE } from './session-cli';
import { USAGE as BOARD_USAGE } from '../board/board-usage';
import { DEFAULT_TOTAL_WORKER_CAP, DEFAULT_WORKER_CAP } from '../../shared/settings/settings';
import { quoteForShell, windowsPowerShellWraps } from '../../shared/panes/shell';
import { MANAGER_FOLDER } from '../manager/manager-terminals';

describe('session names', () => {
  // Two open projects each have a main, and SendMessage addresses one by its name.
  it('names main after its project', () => {
    expect(mainSessionName('/work/My API')).toBe('main-my-api');
  });

  it('names a worker after its project and the pane it is in', () => {
    expect(workerSessionName('/work/api', 2)).toBe('api-terminal-3');
  });

  it('collapses punctuation and trims the hyphens off both ends', () => {
    expect(mainSessionName('/work/--My  "API" v2!--')).toBe('main-my-api-v2');
  });

  // A branch name is cut to fit a shell prompt; a session name is not.
  it('keeps a long project name whole', () => {
    const long = 'a'.repeat(60);
    expect(mainSessionName(`/work/${long}`)).toBe(`main-${long}`);
  });

  it('falls back to project when the name leaves nothing behind', () => {
    expect(mainSessionName('/work/پروژه')).toBe('main-project');
    expect(workerSessionName('/work/!!!', 2)).toBe('project-terminal-3');
  });
});

describe('the manager\'s session names', () => {
  // Its folder is .dashboard, which on its own would name it after a checkout called dashboard.
  it('names main and its workers manager', () => {
    expect(mainSessionName(MANAGER_FOLDER)).toBe('main-manager');
    expect(workerSessionName(MANAGER_FOLDER, 1)).toBe('manager-terminal-2');
    expect(mainSessionName('/work/dashboard')).toBe('main-dashboard');
  });

  it('tells the manager\'s main where projects.yaml is', () => {
    expect(mainPrompt(MANAGER_FOLDER)).toContain(`You work in ${MANAGER_FOLDER}`);
    expect(mainPrompt('/work/api')).not.toContain('projects.yaml');
  });
});

describe('mainPrompt', () => {
  // Main's and every worker's: a part meant for pasting is drawn as a box with its copy buttons (chat-decision-20).
  it('tells main and every worker to write a part meant for pasting as a paste block', () => {
    expect(mainPrompt('/work/api')).toContain(PASTE_BLOCKS_RULE);
    expect(workerInstructions('/work/api', '/work/api', 'terminal')).toContain(PASTE_BLOCKS_RULE);
  });

  it('carries the card\'s dispatch rule word for word', () => {
    expect(mainPrompt('/work/api')).toContain(
      'a pane is for a task I asked for (do X, review X, research X), never for a lookup you need mid-task;'
      + ' those stay inline or in the Agent tool.',
    );
  });

  // A plain run is a screen where there is a screen host and a terminal on Windows (parseRun).
  it('tells main what a plain run starts on its platform', () => {
    expect(mainPrompt('/work/api', 'linux')).toContain('--terminal runs Claude Code in its terminal instead');
    expect(mainPrompt('/work/api', 'win32')).toContain('--screen runs it as a Claude screen instead');
    expect(mainPrompt('/work/api', 'linux', { refused: 'a mistake' })).toBe(mainPrompt('/work/api', 'linux'));
    const onAgent = mainPrompt('/work/api', 'linux', 'other');
    expect(onAgent).toContain('start the agent I chose for workers, other');
    for (const claudes of ['--terminal runs Claude Code in its terminal instead', 'workers --model', 'board ship takes']) {
      expect(mainPrompt('/work/api', 'linux')).toContain(claudes);
      expect(onAgent).not.toContain(claudes);
    }
  });

  // A default changed in settings.ts reaches every text that names it: main plans its fan-out on these.
  it('names the default worker caps in main\'s prompt, the pane usage and the board usage', () => {
    for (const text of [mainPrompt('/work/api'), SESSION_USAGE, BOARD_USAGE]) {
      expect(text).toMatch(new RegExp(`workers\\.cap, ${DEFAULT_WORKER_CAP}\\b`));
      expect(text).toMatch(new RegExp(`workers\\.totalCap, ${DEFAULT_TOTAL_WORKER_CAP}\\b`));
    }
  });
});

describe('mainPrompt verbs', () => {
  // Main once rebuilt dispatch, finish and land as /tmp scripts it lost; the prompt names the verbs.
  // Main once told the user they were on an older build than the one installed.
  // Main once ran another repository's work in a pane on its own page, not knowing project add.
  // Main once landed a loop that swapped the card's rule for its own, relaying the change.
  it('dispatches a card with board ship and names finish, pr land, the budget limit, --version and project add', () => {
    const prompt = mainPrompt('/work/api');
    expect(prompt).toContain('`node "$DASHBOARD_BOARD" ship <id>`');
    expect(prompt).toContain('finish <id>');
    expect(prompt).toContain('`node "$DASHBOARD_COMMAND" pr land <n>`');
    expect(prompt).toContain('`node "$DASHBOARD_COMMAND" pr wait <n>`');
    expect(prompt).toContain('On a conflict it asks the agent on the branch to resolve it');
    // The queue holds over the limit, so main no longer runs budget before each round.
    expect(prompt).toContain('The queue also holds while the 7-day usage is at or over the limit');
    expect(prompt).toContain('`budget --cap <n>`');
    expect(prompt).toContain('`node "$DASHBOARD_COMMAND" --version`');
    // Main once told the user for an hour it had no way to set the workers' model.
    expect(prompt).toContain('`node "$DASHBOARD_COMMAND" workers --model <name> --effort <level>`');
    expect(prompt).toContain('`node "$DASHBOARD_COMMAND" project add <path> --name <name>`');
    expect(prompt).toContain('ask me before landing it rather than relaying the change');
  });

  // A cold install outlasts Bash's two-minute default, and main retried a worker that had started.
  it('tells main to give ship and start --worktree the longest Bash timeout', () => {
    expect(mainPrompt('/work/api')).toContain('start --worktree, like ship');
    expect(mainPrompt('/work/api')).toContain(`longest Bash timeout (${LONGEST_BASH_MS} ms)`);
  });

  // The app counts the slots: main starts work and is told when a queued start starts.
  it('dispatches with pane start, never claim then run', () => {
    const prompt = mainPrompt('/work/api');
    expect(prompt).toContain('  start [--project <name|aka>]');
    expect(prompt).toContain('answering `queued <queue id>, <position>: <why it waits>`; a worker');
    expect(prompt).toContain('  unqueue <queue id>');
    expect(prompt).not.toContain('  claim [');
    expect(prompt).not.toContain('  run <id>');
  });

  // Accounting's main started a worker on ledgeria's page, which reported to a main that knew nothing of it.
  it('sends a project\'s main to another project\'s main for work there, and the manager\'s not', () => {
    const prompt = mainPrompt('/work/api');
    expect(prompt).toContain('--project naming another project is refused');
    expect(prompt).toContain('give that session the task with `node "$DASHBOARD_COMMAND" message send <that name> "<the task>"`');
    expect(prompt).toContain('A message from another project\'s main is a task I gave you through it');
    expect(mainPrompt(MANAGER_FOLDER)).not.toContain('Other projects:');
    expect(mainPrompt(MANAGER_FOLDER)).toContain('--project puts the pane on the page of the project of that name');
  });

  // ~/.dashboard is in no project: both commands refuse there without --project.
  it('tells the manager\'s main which project ship and pr land run in', () => {
    const prompt = mainPrompt(MANAGER_FOLDER);
    expect(prompt).toContain('`node "$DASHBOARD_BOARD" ship <id> --project <name|aka>`');
    expect(prompt).toContain('`node "$DASHBOARD_COMMAND" pr land <n> --project <name|aka>`');
    expect(prompt).toContain('timeout 7200000');
  });
});

const USER_DATA = '/tmp/dash-copy';

describe('appSessionSettings', () => {
  // A worker screen is denied the prompt as a terminal worker is; main, where you are, still asks.
  it('denies prompts to a worker only', () => {
    expect(appSessionSettings(USER_DATA, 'worker', {}).permissions.denyInsteadOfPrompting).toBe(true);
    expect(appSessionSettings(USER_DATA, 'main', {}).permissions).not.toHaveProperty('denyInsteadOfPrompting');
  });

  // Every session the app starts refuses a heavy run in its own call and sends it to the job queue
  // (heavy-runs.ts): main, a worker screen and a terminal worker all build their settings here, so a
  // new way to start a session that skipped them would run its checks in its own call again.
  it('carries the job guard for main and every worker, and says so in their prompts', () => {
    for (const kind of ['main', 'worker'] as const) {
      expect(JSON.stringify(appSessionSettings(USER_DATA, kind, {}).hooks.PreToolUse)).toContain('guard --jobs');
    }
    expect(workerSettings('2:3', USER_DATA, {})).toContain('guard --jobs');
    const node = temporaryFolder('dispatch-');
    writeFileSync(path.join(node, 'package.json'), '{}');
    expect(workerInstructions(node, node, 'terminal')).toContain(HEAVY_RUNS);
    expect(mainPrompt(node)).toContain(HEAVY_RUNS);
  });

  // A proxy set from a page a worker read would send every project's signed-in browser through it.
  it('asks before a session changes the browser proxy, and lets it show the proxy', () => {
    const { permissions } = appSessionSettings(USER_DATA, 'worker', {});
    expect(permissions.ask).toEqual([
      'Bash(node "$DASHBOARD_COMMAND" browser proxy set *)', 'Bash(node "$DASHBOARD_COMMAND" browser proxy clear)']);
    expect(permissions.allow).not.toContain('mcp__dashboard__browser_proxy');
    expect(permissions.allow).toContain('Bash(node "$DASHBOARD_COMMAND" browser *)');
  });

  // An allow rule matches a prefix and skips the classifier: a `job *` one would run any command unjudged (jobs-decision-16).
  it('leaves job run to the guard and auto mode, and allows the queue read and a cancel', () => {
    const { permissions } = appSessionSettings(USER_DATA, 'main', {});
    expect(permissions.allow.filter((rule) => rule.includes(' job'))).toEqual([
      'Bash(node "$DASHBOARD_COMMAND" job list)', 'Bash(node "$DASHBOARD_COMMAND" job cancel *)']);
  });

  it('tells main and a worker of a project with no check the queue knows that its checks run in their own call', () => {
    const python = temporaryFolder('dispatch-');
    writeFileSync(path.join(python, 'tech_news.py'), '');
    for (const prompt of [workerInstructions(python, python, 'terminal'), mainPrompt(python)]) {
      expect(prompt).toContain(NO_KNOWN_CHECKS);
      expect(prompt).not.toContain(HEAVY_RUNS);
    }
  });

  // The shared-tooling guard is a worker's only (shared-tooling-guard.ts): main changes ~/.claude itself.
  it("refuses a worker, terminal or screen, the tooling every session shares, and leaves main's alone", () => {
    expect(JSON.stringify(appSessionSettings(USER_DATA, 'worker', {}).hooks.PreToolUse)).toContain('guard --jobs --worker');
    expect(workerSettings('2:3', USER_DATA, {})).toContain('guard --jobs --worker');
    expect(JSON.stringify(appSessionSettings(USER_DATA, 'main', {}).hooks)).not.toContain('--worker');
  });

  // A worker paused on CI must not come back compacted; main keeps Claude Code's default.
  it('turns idle compaction off for a worker only', () => {
    expect(appSessionSettings(USER_DATA, 'worker', {})).toHaveProperty('idleCompaction', false);
    expect(appSessionSettings(USER_DATA, 'main', {})).not.toHaveProperty('idleCompaction');
  });

  // Every worker start, terminal or screen, builds its settings here, so none can skip what is off.
  it('turns off what a worker starts without, and leaves main\'s alone', () => {
    const off = { enabledPlugins: { 'typescript-lsp@claude-plugins-official': false }, skillOverrides: { 'anthropic-skills:pdf': 'off' }, disableClaudeAiConnectors: true } as const;
    expect(appSessionSettings(USER_DATA, 'worker', off)).toMatchObject(off);
    for (const key of Object.keys(off)) expect(appSessionSettings(USER_DATA, 'main', off)).not.toHaveProperty(key);
    expect(JSON.parse(workerSettings('2:3', USER_DATA, off))).toMatchObject(off);
  });
});

describe('workerSettings', () => {
  // A hook that calls the session command under a verb HOOK_VERBS lacks would start a quit app, or be
  // refused as another build into a log nobody reads.
  it('calls the session command only with a hook verb', () => {
    const groups: { hooks: { command: string }[] }[] = Object.values(JSON.parse(workerSettings('2:3', USER_DATA, {})).hooks).flat() as never;
    const verbs = groups.flatMap((group) => group.hooks).map((hook) => /"\$DASHBOARD_SESSION" (\w+)/.exec(hook.command)?.[1]);
    expect(new Set(verbs.filter((verb) => verb !== undefined))).toEqual(new Set(HOOK_VERBS));
  });
  // Without one of them the watchdog cannot tell a hang from a long call (stall.ts).
  it('runs every hook the session\'s clock is kept by', () => {
    const { hooks } = JSON.parse(workerSettings('2:3', USER_DATA, {}));
    const commands = (event: string): string[] => hooks[event].flatMap((group: { hooks: { command: string }[] }) => group.hooks.map((hook) => hook.command));
    for (const event of CLOCK_HOOKS) expect(commands(event).some((command) => command.includes('"$DASHBOARD_SESSION" notify 2:3'))).toBe(true);
  });
  // Stop reports done whatever the worker remembered to say; the permission prompt reports blocked.
  it('hooks the end of the turn and the permission prompt to the session command', () => {
    const settings = JSON.parse(workerSettings('2:3', USER_DATA, {}));
    expect(settings.hooks.Stop[0].hooks[0].command).toBe('node "$DASHBOARD_SESSION" notify 2:3 done --stop-input');
    expect(settings.hooks.Notification[0].matcher).toBe('permission_prompt');
    expect(settings.hooks.Notification[0].hooks[0].command).toBe('node "$DASHBOARD_SESSION" notify 2:3 blocked');
  });

  // A follow-up typed into a finished worker, or a permission answered, puts it back to work.
  it('reports running when a prompt is submitted or a tool has run', () => {
    const settings = JSON.parse(workerSettings('2:3', USER_DATA, {}));
    expect(settings.hooks.UserPromptSubmit[0].hooks[0].command).toBe('node "$DASHBOARD_SESSION" notify 2:3 running --prompt-input');
    expect(settings.hooks.PostToolUse[0].hooks[0].command).toBe('node "$DASHBOARD_SESSION" notify 2:3 running --tool-input');
  });

  // A Bash call killed at the pane's memory cap is told so (killed-at-cap.ts) in every session the app
  // starts, a terminal worker's too, or the agent reads a bare "Killed" and runs it into the cap again.
  it("hears a failed Bash call for main and every worker, to name a kill at the pane's cap", () => {
    for (const kind of ['main', 'worker'] as const) {
      expect(appSessionSettings(USER_DATA, kind, {}).hooks.PostToolUseFailure).toEqual([{ matcher: 'Bash', hooks: [expect.objectContaining({ command: expect.stringContaining('guard --jobs') })] }]);
    }
    expect(JSON.stringify(JSON.parse(workerSettings('2:3', USER_DATA, {})).hooks.PostToolUseFailure)).toContain('guard --jobs');
  });

  // Which call the worker is in, for its stall (stall.ts), beside the board guard.
  it('reports each tool call starting and ending, failed or not', () => {
    const settings = JSON.parse(workerSettings('2:3', USER_DATA, {}));
    expect(settings.hooks.PostToolUseFailure.at(-1).hooks[0].command).toBe('node "$DASHBOARD_SESSION" notify 2:3 running --tool-input');
    expect(settings.hooks.PreToolUse.at(-1).hooks[0].command).toBe('node "$DASHBOARD_SESSION" notify 2:3 running --tool-input');
    expect(settings.hooks.PreToolUse.at(-1).matcher).toContain('Bash');
    expect(settings.hooks.PreToolUse.length).toBeGreaterThan(1);
  });

  // A fresh machine has no rule for them in ~/.claude/settings.json.
  it('allows the pane, session, board and feedback commands, and reading the budget and the version', () => {
    expect(JSON.parse(workerSettings('2:3', USER_DATA, {})).permissions.allow).toEqual(expect.arrayContaining([
      'Bash(node "$DASHBOARD_COMMAND" pane *)', 'Bash(node "$DASHBOARD_COMMAND" session *)', 'Bash(node "$DASHBOARD_BOARD" *)',
      'Bash(node "$DASHBOARD_COMMAND" budget)', 'Bash(node "$DASHBOARD_COMMAND" --version)', 'Bash(node "$DASHBOARD_COMMAND" feedback *)',
    ]));
  });

  // A copy started with --user-data-dir saves its screenshots under its own folder, so that is the one read.
  it('allows reading the screenshots and script answers in the folder the app saves into', () => {
    expect(JSON.parse(workerSettings('2:3', USER_DATA, {})).permissions.allow).toContain('Read(//tmp/dash-copy/browser-files/**)');
  });

  // A terminal worker carries everything a screen does, so a key added to the shared settings reaches both:
  // its PreToolUse and PostToolUseFailure hooks are the shared ones and then its own.
  it('carries every app session setting', () => {
    const settings = JSON.parse(workerSettings('2:3', USER_DATA, {}));
    const shared = { ...settings, hooks: { ...settings.hooks, PreToolUse: settings.hooks.PreToolUse.slice(0, -1), PostToolUseFailure: settings.hooks.PostToolUseFailure.slice(0, -1) } };
    expect(shared).toMatchObject(appSessionSettings(USER_DATA, 'worker', {}));
  });

  // Every other space in it is inside a string, and Windows PowerShell wraps a word for claude only when
  // it finds one outside: without this one the JSON reached claude cut at each space, claude took the
  // first piece for a settings file that was not there, and the worker's pane never started.
  it('has a space outside its strings, so Windows PowerShell hands it over whole', () => {
    expect(workerSettings('2:3', USER_DATA, {}).startsWith('{ "hooks":')).toBe(true);
    expect(windowsPowerShellWraps(workerSettings('2:3', USER_DATA, {}))).toBe(true);
  });
});

describe('workerArguments', () => {
  it('hands the prompt over as the argument, ending with the message to main', () => {
    const agentArguments = workerArguments('/bin/zsh', '/work/api', '/work/api', '2:3', 3, 'fix the tests', '/work/api', 'ccaaf965-c864-48db-8044-30bf27d93087', USER_DATA, {}, NO_CHOICE);
    expect(agentArguments[1]).toContain('--session-id ccaaf965-c864-48db-8044-30bf27d93087 --name api-terminal-4 --permission-mode auto --settings ');
    expect(agentArguments[1]).toMatch(/'fix the tests\n\nWhen done, end your turn with your report to main-api, saying what you did: the app hands it your last message\.'$/);
  });
});

// On 2.62 the browser rule reached a worker only through the MCP server's blurb, and a brief naming
// Claude in Chrome won. Every way a worker starts carries it in its own system prompt.
describe('workerInstructions', () => {
  it('is appended to a terminal worker started or resumed, and holds the browser rule', () => {
    const appended = quoteForShell(workerInstructions('/work/api', '/work/api', 'terminal'), '/bin/zsh');
    expect(workerInstructions('/work/api', '/work/api', 'terminal')).toContain(WORKER_BROWSER_RULE);
    expect(workerArguments('/bin/zsh', '/work/api', '/work/api', '2:3', 3, 'fix', '/work/api', 'session', USER_DATA, {}, NO_CHOICE)[1]).toContain(`--append-system-prompt ${appended}`);
    expect(workerResumeArguments('/bin/zsh', '2:5', '/work/api', '/work/api', 'session', USER_DATA, {}, NO_CHOICE)[1]).toContain(`--append-system-prompt ${appended}`);
  });

  // A terminal shows a diagram's code (chat-decision-26).
  it('tells main and a worker on a screen how to draw a diagram, and no worker in a terminal', () => {
    expect(mainPrompt('/work/api')).toContain(DIAGRAM_RULE);
    expect(workerInstructions('/work/api', '/work/api', 'screen')).toContain(DIAGRAM_RULE);
    expect(workerInstructions('/work/api', '/work/api', 'terminal')).not.toContain(DIAGRAM_RULE);
  });

  // The brief is read from the project, not the worktree: a swap of the two folders drops it.
  it('reads the brief from the project when the worker runs in a worktree', () => {
    const project = temporaryFolder('dispatch-project-');
    const worktree = temporaryFolder('dispatch-worktree-');
    mkdirSync(path.join(project, '.dashboard'));
    writeFileSync(path.join(project, '.dashboard', 'worker-brief.md'), 'Run the checks through the queue.\n');
    const inWorktree = quoteForShell(workerInstructions(project, worktree, 'terminal'), '/bin/zsh');
    expect(workerArguments('/bin/zsh', project, worktree, '2:3', 3, 'fix', project, 'session', USER_DATA, {}, NO_CHOICE)[1]).toContain(`--append-system-prompt ${inWorktree}`);
    expect(workerResumeArguments('/bin/zsh', '2:5', project, worktree, 'session', USER_DATA, {}, NO_CHOICE)[1]).toContain(`--append-system-prompt ${inWorktree}`);
    expect(workerInstructions(worktree, project, 'terminal')).not.toContain('Run the checks through the queue.');
  });
});

describe('workerResumeArguments', () => {
  // Resumed into another pane after a restart, its hooks must report to that pane.
  it('resumes with the flags a worker starts with, reporting to the pane it is in now', () => {
    const agentResumeArguments = workerResumeArguments('/bin/zsh', '2:5', '/work/api', '/work/api', 'ccaaf965-c864-48db-8044-30bf27d93087', USER_DATA, {}, NO_CHOICE);
    expect(agentResumeArguments[1]).toContain('--resume ccaaf965-c864-48db-8044-30bf27d93087 --permission-mode auto --settings ');
    expect(agentResumeArguments[1]).toContain(quoteForShell(workerSettings('2:5', USER_DATA, {}), '/bin/zsh'));
  });
});
