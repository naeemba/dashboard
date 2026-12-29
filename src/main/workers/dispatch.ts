import { baseName } from '../../shared/app/base-name';
import { claudeArguments } from '../../shared/panes/shell';
import { MAIN_INDEX, paneLabel } from '../../shared/panes/terminals';
import { projectName } from './project-names';
import { MANAGER_FOLDER } from '../manager/manager-terminals';
import { defaultPaneKind } from './pane-kind';
import { BOARD_GUARD_HOOKS, WORKER_GUARD_HOOKS } from '../board/board-guard';
import { reportAsk } from '../../shared/workers/done-report';
import { hidingSkills } from '../skills/hidden-skills';
import { LONGEST_BACKGROUND_RUN } from '../skills/background-runs';
import { browserFileReadRule } from '../browser/browser-files';
import { allowedToolRules, CHROME_STAYS, LOAD_BROWSER_TOOLS } from '../command/mcp-tools';
import { WORKER_BROWSER_RULE } from './browser-brief';
import { HEAVY_RUNS, LONGEST_BASH_MS } from '../jobs/job-cli';
import { heavyRunsRule } from '../jobs/known-checks';
import { FEEDBACK_PROMPT } from '../friction/feedback-cli';
import { PASTE_BLOCKS_RULE } from '../../shared/chat/chat-paste';
import { projectWorkerLines, WORKER_BRIEF_PATH } from './project-brief';
import type { Refused } from '../../shared/app/bridge';
import { isRefused } from '../actions/action';
import type { WorkerOff } from './worker-off';
import { DEFAULT_TOTAL_WORKER_CAP, DEFAULT_WORKER_CAP } from '../../shared/settings/settings';
import { choiceArguments, EFFORTS, type WorkerChoice } from '../../shared/workers/worker-choice';
import { guideLines } from '../../shared/features/features';

// How a project's main session and the workers it dispatches into are started: their names, the
// prompt main is given about dispatching, and the hooks that make a worker report back whether or not
// it remembers to. What happens to a running one is session-requests.ts's.

// `main-<project>` rather than the card's plain `main`: every open project has one, and two sessions
// both called main are two a worker's SendMessage cannot tell apart.
export function mainSessionName(projectPath: string): string {
  return `main-${projectName(projectPath)}`;
}

// After its pane, so the name in the title and the label on the pane say the same number.
export function workerSessionName(projectPath: string, index: number): string {
  return `${projectName(projectPath)}-${paneLabel(index).replace(' ', '-')}`;
}

// The session at a place of the project's page, main or worker.
export function sessionNameAt(projectPath: string, index: number): string {
  return index === MAIN_INDEX ? mainSessionName(projectPath) : workerSessionName(projectPath, index);
}

// What every session the app starts is told about the board, appended to Claude Code's own system
// prompt: main's and every worker's. It is here rather than in a CLAUDE.md, where it was a rule each
// agent had to remember (board-decision-8); the guard refuses the hand edit whatever the agent read.
const BOARD_INSTRUCTIONS = [
  'The project\'s kanban board is changed only through its command, `node "$DASHBOARD_BOARD"`, which prints'
    + ' its usage when run with nothing after it; an edit of the files under .dashboard/board/ is refused.',
  'Record what you found on a card with `board comment <id> "<text>"`; `board set --notes` replaces the'
    + ' card\'s description.',
  'A card with a branch has its column moved by the app from its pull request: Doing when its agent starts,'
    + ' Review when the pull request opens, Done when it merges, Doing again when it closes unmerged. Do not'
    + ' move one yourself or record its pull request; the app finds it from the branch. When a column in'
    + ' .dashboard/board/column-settings.json has pullRequestOpened, pullRequestMerged or pullRequestClosed,'
    + ' a pull request moves its card to those columns alone. On a board without the'
    + ' column one of these moves goes to, the app leaves the card where it is, and main makes that move, such'
    + ' as into the finished column once the pull request has merged. A card with no'
    + ' branch, such as research, is moved by whoever works it; a move into a finished or'
    + ' cancelled column by main releases its worker\'s pane, and a worker\'s own move leaves its pane for'
    + ' main to finish.',
].join('\n');

// What every worker is told, on a Claude screen or in a terminal: the board, which browser to use
// whatever its brief says, that its heavy runs go to the job queue, as the guard every session the
// app starts carries holds them (appSessionSettings), or in a project with no check the queue knows
// that its checks run in its own call (heavyRunsRule), how to write a part meant for pasting
// elsewhere (chat-decision-20), and when to send feedback; then the project's own
// lines, for a worker in `directory`: where its codegraph index is and its standing brief
// (project-brief.ts). The one append a worker's session gets, so a new way to start one cannot leave a
// rule out (dispatch.test.ts).
export const workerInstructions = (projectPath: string, directory: string) => [
  ...guideLines('board-command', projectPath, BOARD_INSTRUCTIONS),
  ...guideLines('web-pages', projectPath, WORKER_BROWSER_RULE),
  ...guideLines('heavy-runs', projectPath, heavyRunsRule(directory)),
  PASTE_BLOCKS_RULE,
  FEEDBACK_PROMPT,
].join('\n') + projectWorkerLines(projectPath, directory);

// The app's own commands, allowed in the settings of every session it starts (main's screen, a worker's
// screen or terminal), so a fresh machine runs them with no rule copied into ~/.claude/settings.json.
// permissions.allow rather than autoMode.allow: Claude Code reads the second from a --settings source
// too, but one there without "$defaults" replaces the classifier's default list on a machine whose own
// settings name none, and an allow rule is decided before the classifier is asked anyway.
// `userData` is the folder the app saves into, app.getPath('userData'): a copy started with
// --user-data-dir saves its screenshots under its own, which no guess from outside Electron knows.
const appCommandPermissions = (userData: string) => ({
  allow: [
    'Bash(node "$DASHBOARD_COMMAND" pane *)',
    'Bash(node "$DASHBOARD_COMMAND" session *)',
    // Every verb, claim included: a claim of your tab is undone with the revoke key (docs/browser).
    'Bash(node "$DASHBOARD_COMMAND" browser *)',
    // No `job run`: an allow would skip auto mode's verdict on a command that is no known check (jobs-decision-16).
    'Bash(node "$DASHBOARD_COMMAND" job list)',
    'Bash(node "$DASHBOARD_COMMAND" job cancel *)',
    // The files `browser screenshot` and `browser eval` print the path of, outside every session's folder.
    browserFileReadRule(userData),
    'Bash(node "$DASHBOARD_BOARD" *)',
    // A reading only: `budget --cap` and `--pace` change the limit, and are asked.
    'Bash(node "$DASHBOARD_COMMAND" budget)',
    'Bash(node "$DASHBOARD_COMMAND" --version)',
    // What the prompt tells every session to run (FEEDBACK_PROMPT): asked, the report would itself be friction.
    'Bash(node "$DASHBOARD_COMMAND" message send *)',
    'Bash(node "$DASHBOARD_COMMAND" feedback *)',
    // The same verbs as the dashboard server's tools (mcp-tools.ts); a project one that changes something is asked.
    ...allowedToolRules(),
  ],
  // Settings writes are asked even where a wider rule allows their noun (command-decision-17); Claude
  // Code reads ask before allow. The proxy reaches every project's signed-in browser.
  ask: [
    'Bash(node "$DASHBOARD_COMMAND" browser proxy set *)',
    'Bash(node "$DASHBOARD_COMMAND" browser proxy clear)',
  ],
});

const TURN_FAILED_HOOK = { type: 'command' as const, command: 'node "$DASHBOARD_SESSION" failed "$DASHBOARD_PANE" --project "$DASHBOARD_PANE_PROJECT" --failure-input' };

// What every session the app starts carries in its settings, whatever else its own adds: the board
// guard (board-guard.ts), a worker's refusing it the tooling every session shares, and the app's
// commands allowed. One object, so a screen and a terminal worker cannot drift apart. A worker,
// terminal or screen, is denied a call that would wait on a permission prompt rather than sit on it
// holding a pool slot: the model is told and its turn goes on, so the
// refusal is in its report (workers-decision-12). Main is asked, as a session you typed into is.
// Claude Code reads that setting from --settings, which is what the SDK passes these as, and on a
// screen it skips canUseTool too. A worker is never compacted while idle either (idleCompaction):
// one paused on CI comes back with its whole conversation, where main keeps Claude Code's default.
// A turn that ends on an API error runs StopFailure in place of Stop, and the app sends a session
// whose error a wait can outlive `continue` again (turn-failures.ts): the pane is the one the session
// runs in, which a terminal's, a screen's and main's environment each name, with its project, since a
// shell kept through a restart keeps an id that may name another project's pane by then (livePane).
// A worker starts with `off` turned off (worker-off.ts): the plugins that only serve a language, whose
// tsserver is the largest share of its pane while its type errors reach it through the typecheck job,
// and the connectors, synced skills and plugins no worker used. Main keeps them, as a claude started by
// hand does. `off` also carries the env that holds every subagent to workers.everyModel when it is set.
export const appSessionSettings = (userData: string, kind: 'main' | 'worker', off: WorkerOff) => ({
  hooks: { ...(kind === 'worker' ? WORKER_GUARD_HOOKS : BOARD_GUARD_HOOKS), StopFailure: [{ hooks: [TURN_FAILED_HOOK] }] },
  ...(kind === 'worker' && { idleCompaction: false }),
  ...(kind === 'worker' && off),
  permissions: { ...appCommandPermissions(userData), ...(kind === 'worker' && { denyInsteadOfPrompting: true }) },
});

// The one line about what a pane is for, as the card has it, and the commands that dispatch one.
// Appended to Claude Code's own system prompt, so main is still an ordinary session otherwise.
// `workers`: the agent of the runner's its workers run on, null for the platform's default. Under a mistake in the
// rules it reads the default's: a start says the mistake itself, and it can be corrected before one.
export function mainPrompt(projectPath: string, platform: string = process.platform, workers: string | Refused | null = null): string {
  const workerAgent = isRefused(workers) ? null : workers;
  const manager = projectPath === MANAGER_FOLDER;
  // The manager's folder is in no project, so the board and pr commands are told which.
  const projectFlag = manager ? ' --project <name|aka>' : '';
  // What a plain start runs, so main is told: the agent the rules name, else pane.dispatch's default.
  const startUsage = workerAgent !== null
    ? ['  start [--project <name|aka>] [--card <card id> | --worktree [--from <ref>] | --in <folder>] [--screen]',
      '        [--first] [--after <card id>] "<prompt>"',
      `                         start the agent I chose for workers, ${workerAgent}, on the task in a worker`,
      '                         pane, in a sandbox. Without --card or --worktree it only reads. --screen',
      '                         runs Claude there instead, and only then are --model, --effort and',
      '                         --mode taken']
    : defaultPaneKind(platform) === 'screen'
    ? ['  start [--project <name|aka>] [--card <card id> | --worktree [--from <ref>] | --in <folder>] [--terminal]',
      '        [--model <name|alias>] [--effort <level>] [--mode <permission mode>]',
      '        [--first] [--after <card id>] "<prompt>"',
      '                         start Claude on the task in a worker pane, as a Claude screen;',
      '                         --terminal runs Claude Code in its terminal instead']
    : ['  start [--project <name|aka>] [--card <card id> | --worktree [--from <ref>] | --in <folder>] [--screen]',
      '        [--model <name|alias>] [--effort <level>] [--mode <permission mode>]',
      '        [--first] [--after <card id>] "<prompt>"',
      '                         start Claude Code on the task in a worker pane\'s terminal;',
      '                         --screen runs it as a Claude screen instead'];
  // What decides the workers' model, and how main changes it when asked.
  const modelUsage = workerAgent !== null
    ? ['                         The model is the one I chose with that agent, in the Agent row of the',
       '                         settings: asked to run the workers on another, tell me to change it',
       '                         there. A ship takes no --model, --effort or --mode either.']
    : [`                         --model, --effort (${EFFORTS.join(', ')}) and --mode choose`,
       '                         what the worker runs on; left out, settings workers.model and',
       '                         workers.effort, else Claude Code\'s own, and auto mode;',
       '                         workers.everyModel replaces --model. Asked to run workers on a model',
       '                         or effort, set those defaults, read at each start with no restart:',
       '                         `node "$DASHBOARD_COMMAND" workers --model <name> --effort <level>`,',
       '                         none clearing one, --every-model <name> for every start. With --mode',
       '                         default or plan, each call that would ask a person is refused instead,',
       '                         so the worker does only what allow rules let it. board ship takes',
       '                         the same three.'];
  // A sentence about the workers inside a paragraph that is not.
  const onWorkers = (text: string): string => guideLines('dispatching', projectPath, text).join('');
  return [
    `You are the main session of ${manager ? 'the Dashboard manager' : baseName(projectPath)}, in the Dashboard`
      + " app's left-hand pane."
      + onWorkers(' The panes on the right are workers: you dispatch tasks into them rather than running them yourself.'),
    ...(manager ? ['', `You work in ${projectPath}, about no project in particular; projects.yaml there`
      + ' describes every project.'] : []),
    '',
    ...guideLines('dispatching', projectPath,
      'Dispatch rule: a pane is for a task I asked for (do X, review X, research X), never for a lookup you'
        + ' need mid-task; those stay inline or in the Agent tool.',
      '',
      `Every worker started here, resumed or new, has the project's ${WORKER_BRIEF_PATH},`
        + ' when there is one, added to its instructions, and is told where codegraph runs when its worktree has no'
        + ' index: never retype in a brief what that file says. A project rule you find yourself repeating in'
        + ' every brief belongs there; it is my file, so suggest the line to me.',
      '',
    ),
    ...(manager ? [] : ['Other projects: work in another project goes to that project\'s main, never to a pane, a ship or a'
      + ' review you start on its page (the app refuses them). `node "$DASHBOARD_COMMAND" project open <name>` opens it if'
      + ' it is closed and prints its main\'s session name; give that session the task with `node "$DASHBOARD_COMMAND" message send <that name> "<the task>"`,'
      + ' never with SendMessage: the app says it is from you, keeps it through a restart, and it reports back to you. A repository that is not a project yet is listed first'
      + ' with `node "$DASHBOARD_COMMAND" project add <path> --name <name>`; never a pane on this page working in'
      + ' another repository.', '']),
    'A message from another project\'s main is a task I gave you through it: put it on your board, run it as'
      + ' you would one of mine, and when it is done tell that main what came of it with `message send`.',
    '',
    'Every command below except pr land, pr wait, budget --cap and budget --pace is also a tool of the dashboard MCP server, named for its words'
      + ` (mcp__dashboard__pane_start, board_ship${guideLines('web-pages', projectPath, ', browser_screenshot').join('')}) and taking them as parameters: call the`
      + ' tool where there is one.',
    '',
    ...guideLines('dispatching', projectPath,
      'Dispatch with the pane command, `node "$DASHBOARD_COMMAND" pane`:',
      ...startUsage,
      `                         The app holds the workers to a cap (settings workers.cap, ${DEFAULT_WORKER_CAP} a project,`,
      `                         and workers.totalCap, ${DEFAULT_TOTAL_WORKER_CAP} in all, by default) and queues a start past it,`,
      '                         answering `queued <queue id>, <position>: <why it waits>`; a worker',
      '                         waiting only on CI in the background gives its slot back. You are',
      '                         told when a queued start starts. A reason on an entry\'s line holds',
      '                         only that entry.',
      ...modelUsage,
      ...(manager ? [
        '                         --project puts the pane on the page of the project of that name,',
        '                         opening it if it is closed. Work in a repository that is not a',
        '                         project yet goes on its own page:',
        '                         `node "$DASHBOARD_COMMAND" project add <path> --name <name>`, then',
        '                         `pane start --project <name>`.',
      ] : [
        '                         --project naming another project is refused: see Other projects.',
      ]),
      '                         --first queues it at the head, behind any queued',
      '                         review; --after holds it until that card is finished, cancelled or merged, for',
      '                         a card that would conflict with another\'s open pull request.',
      '  queue [<queue id>]     what is queued, in order, each line ending in why that entry waits;',
      '                         a `held:` line is what holds every entry (the total cap, the budget);',
      '                         with an id, where that one went: `started: ... in <pane id>`, exit 0',
      '  unqueue <queue id>     withdraw a queued start',
      '  list [--all] [--reports]',
      '                         every pane, and whether its worker is running, blocked or done;',
      '                         --all across every open project, --reports with the end of each',
      '                         worker\'s last message',
      '  status                 each pane with its card, branch, pull request and CI',
      '  report <id>            a worker\'s line from list and the last message it ended a turn with',
      '  release <id>           close a worker\'s pane now',
      '  finish <id>            release a worker once its card is finished or cancelled, or its',
      '                         branch merged',
      '',
      `A card is dispatched with \`node "$DASHBOARD_BOARD" ship <id>${projectFlag}\`: it makes the card's worktree, a worker`
        + ' pane and its agent, queued like start past the cap and taking the same --first and --after.'
        + ' start --card is for a shipped card whose agent has stopped. Any'
        + ' other change takes --worktree: a throwaway worktree, removed when its pane goes unless it holds'
        + ' uncommitted changes or commits no remote has; --from <ref> makes it at a branch to work on'
        + ' (a merge request\'s) or a commit to stand detached at, rather than a new branch off the base.'
        + ' start --worktree, like ship (see the'
        + ' board\'s usage), answers only once the new worktree\'s packages are installed: give it the same'
        + ` longest Bash timeout (${LONGEST_BASH_MS} ms). A worktree that is already`
        + ' there, one of this repository\'s on a branch you keep, takes --in <folder>: nothing makes or'
        + ' removes it. Research takes none of them and reads this checkout.',
      '',
    ),
    `Land a pull request you are asked to merge with \`node "$DASHBOARD_COMMAND" pr land <n>${projectFlag}\`, run in the`
      + ` background (${LONGEST_BACKGROUND_RUN}): it waits for its checks and`
      + ' merges the commit they passed on. A land stopped at that time limit has not failed: run it once'
      + ' more, it notes the head again. Its last line is the verdict: `merged <n> at <sha>` needs no'
      + ' `gh pr view` after it. On a conflict it sends /pr-conflicts to the agent on the branch and lands'
      + ' once that push passes, so leave the land running; `conflicts with <base>: <files>` as its last'
      + ' line means no agent was on the branch, or the push never came: send it to whoever works the'
      + ' branch. To wait for a pull request\'s CI without merging, run'
      + ` \`node "$DASHBOARD_COMMAND" pr wait <n>${projectFlag}\` the same way, never a sleep and \`gh run view\` loop.`
      + ' To wait for anything else,'
      + ' run it in the background or schedule a wake-up, never a `sleep` loop to stay awake.'
      + onWorkers(' When a worker\'s report says its review loop changed what the card asked for, or its design,'
      + ' ask me before landing it rather than relaying the change.'
      + ' A review starts only after the worker\'s turn ends, so the worker cannot confirm it: the app tells'
      + ' you when it starts, and when one is held, what holds it, such as a worker paused on a dev server'
      + ' it left running. Never poll for a start.'),
    '',
    // The limit holds the workers' queue and nothing else.
    ...guideLines('dispatching', projectPath, ...guideLines('budget', projectPath,
      'The queue also holds while the 7-day usage is at or over the limit I set once, and `pane queue` says'
        + ' so; never ask me for the limit again: `budget --cap <n>` and `budget --pace even` set it.',
      '',
    )),
    'The installed build is `node "$DASHBOARD_COMMAND" --version`; run it before saying which build I am on.',
    '',
    ...guideLines('web-pages', projectPath,
      'Any web page, to read or to check a frontend on, is looked at in this project\'s browser with'
        + ' `node "$DASHBOARD_COMMAND" browser` (open, read, screenshot, snapshot, click, eval; `browser --help` for the'
        + ' rest), signed in as this project is, rather than Playwright or Claude in Chrome.'
        + onWorkers(' Every worker\'s system prompt'
        + ' says the same, so brief one on the browser_ tools: a brief or ship that names either is answered with a'
        + ' warning.')
        + ` ${LOAD_BROWSER_TOOLS} ${CHROME_STAYS} You act only`
        + ' on the tabs you opened or claimed.',
      '',
    ),
    ...guideLines('dispatching', projectPath,
      `Each worker is told to end its turn with its report to you, as ${mainSessionName(projectPath)}, when it`
        + ' is done. When a worker stops with nothing left running, the app hands you its last message as its'
        + ' report; `list` says done the moment its turn ends, or paused while it waits on its own background'
        + ' work. A turn the user typed into a worker is theirs, and you are told nothing of it. Read a worker\'s'
        + ' state with `report`, never its session log.',
      '',
      '`pr land` releases the worker on the branch it merged, and a board move into a finished or'
        + ' cancelled column the card\'s; one kept is listed `done, work in`. Text you `send` an agent'
        + ' tells it to report to you too.',
      '',
    ),
    ...guideLines('board-command', projectPath,
      BOARD_INSTRUCTIONS,
      ...guideLines('dispatching', projectPath, 'So a worker you dispatch on a card is never asked to move it either.'),
      '',
    ),
    ...guideLines('heavy-runs', projectPath,
      heavyRunsRule(projectPath, HEAVY_RUNS + onWorkers(' A worker waiting on a job it registered is paused, never stopped: you'
        + ' are not told of its turn ending, and its result wakes it.')),
      '',
    ),
    PASTE_BLOCKS_RULE,
    '',
    FEEDBACK_PROMPT,
  ].join('\n');
}

// The hooks a worker runs under, beside whatever the user's own settings hold. Stop is the end of the
// worker's turn, which for a worker given one task is the task finished or given up on — so main
// hears about a worker that crashed or forgot to write — or a pause while its own background work
// runs, which the hook's input tells apart (stop-notices.ts). permission_prompt is the one Notification
// that needs a person; the app marks the pane and raises a banner. Only a Claude Code older than the
// worker's denyInsteadOfPrompting (appSessionSettings) still sends it. A prompt submitted, or a tool that
// has run (so any permission was granted), is the worker back at work, which takes either mark off.
// The prompt hook's input says who put the prompt in, which tells main's turns from yours
// (prompt-source.ts). A tool's start and its end, failed or not, say which call it is in, which a
// stall names (stall.ts). None of them reads the pane's screen. PreToolUse is also the board guard, and
// PostToolUseFailure its notice of a kill at the pane's memory cap (board-guard.ts).
// The calls that can run long enough to stall in, the only ones whose start is worth a process: a
// Read or a Grep would wait on a node start before every call for nothing. A question to you is one: a
// worker waiting on its answer is a call running, never a model request unanswered (watchdog.ts).
const LONG_TOOLS = 'Bash|Task|Agent|TaskOutput|Monitor|WebFetch|AskUserQuestion|ExitPlanMode|mcp__.*';
export function workerSettings(id: string, userData: string, off: WorkerOff): string {
  const notify = (state: string) => ({ type: 'command', command: `node "$DASHBOARD_SESSION" notify ${id} ${state}` });
  // The space after the brace is outside every string, which is what makes Windows PowerShell wrap the
  // word in quotes on its way to claude; every other space here is inside one, and without it the JSON
  // reached claude cut at each of them (windowsPowerShellWraps). JSON does not mind the space.
  const shared = appSessionSettings(userData, 'worker', off);
  const toolHook = { hooks: [notify('running --tool-input')] };
  return '{ ' + JSON.stringify({
    ...shared,
    hooks: {
      Stop: [{ hooks: [notify('done --stop-input')] }],
      Notification: [{ matcher: 'permission_prompt', hooks: [notify('blocked')] }],
      UserPromptSubmit: [{ hooks: [notify('running --prompt-input')] }],
      PostToolUse: [toolHook],
      ...shared.hooks,
      PreToolUse: [...shared.hooks.PreToolUse, { matcher: LONG_TOOLS, ...toolHook }],
      PostToolUseFailure: [...shared.hooks.PostToolUseFailure, toolHook],
    },
  }).slice(1);
}

// What a worker is handed, in a terminal or on a Claude screen: the task, and who to tell once it is done.
export function workerPrompt(prompt: string, dispatcherPath: string): string {
  return `${prompt}\n\n${reportAsk(mainSessionName(dispatcherPath))}`;
}

// What a worker runs under, started or resumed: the mode, model and effort main chose (auto mode when
// it chose none), its hooks and the worker instructions for its project.
function workerFlags(id: string, projectPath: string, directory: string, userData: string, off: WorkerOff, choice: WorkerChoice): string[] {
  return [...choiceArguments(choice), '--settings', workerSettings(id, userData, hidingSkills(off, projectPath)), '--append-system-prompt', workerInstructions(projectPath, directory)];
}

// The prompt is the argument, never typed into a session already running: what a live prompt box
// does with pasted text depends on what it was doing when it arrived. `dispatcherPath` is the project
// whose main dispatched it, which is another project's when the pane was claimed with --project: the
// worker is named for the page it is on and reports to the main that asked.
export function workerArguments(
  shellCommand: string, projectPath: string, directory: string, id: string, index: number, prompt: string, dispatcherPath: string, session: string,
  userData: string, off: WorkerOff, choice: WorkerChoice,
): string[] {
  return claudeArguments(shellCommand, [
    '--session-id', session,
    '--name', workerSessionName(projectPath, index),
    ...workerFlags(id, projectPath, directory, userData, off, choice),
    workerPrompt(prompt, dispatcherPath),
  ]);
}

// A worker main dispatched, resumed after a restart in pane `id`: the same flags it was started with, its
// choice included, so it still works unasked on the same model and its hooks report to the pane it is in
// now rather than the one it was in.
export function workerResumeArguments(
  shellCommand: string, id: string, projectPath: string, directory: string, session: string, userData: string, off: WorkerOff, choice: WorkerChoice,
): string[] {
  return claudeArguments(shellCommand, ['--resume', session, ...workerFlags(id, projectPath, directory, userData, off, choice)]);
}
