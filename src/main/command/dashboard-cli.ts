import { USAGE as BOARD_USAGE } from '../board/board-usage';
import { BROWSER_USAGE } from '../browser/browser-cli';
import { PROJECT_USAGE } from '../projects/project-cli';
import { SESSION_USAGE } from '../workers/session-cli';
import { BUDGET_USAGE } from './budget-cli';
import { WORKERS_USAGE } from './workers-cli';
import { DOCS_USAGE } from './docs-cli';
import { PULL_REQUEST_USAGE } from './pull-request-cli';
import { JOB_USAGE } from '../jobs/job-cli';
import { FEEDBACK_USAGE } from '../friction/feedback-cli';
import { APP_USAGE } from './app-cli';
import { PAGE_USAGE } from '../pages/page-cli';
import { AGENT_USAGE } from '../runner/agent-cli';
import { PROFILE_USAGE } from '../agents/profiles/profile-cli';
import { GUIDE_USAGE } from '../agents/instructions/guide-cli';
import { commandRefusal, isCommandOn } from '../../shared/features/features';

// The `dashboard` command's first word: which program the rest of the words go to, or whether they are
// the app's own. One command, `dashboard <noun> <verb> ...`, run from any terminal through the launcher
// rebuild.sh installs, or as `node "$DASHBOARD_COMMAND"` in a pane.
//
// Each noun owns its verbs. The program a noun names parses everything after it, exactly as it did
// when it was a command of its own, so `dashboard board move <id> Done` and `node "$DASHBOARD_BOARD"
// move <id> Done` are one parser and cannot drift apart. A new noun is a row in NOUNS, a line in
// DASHBOARD_USAGE, a row in NOUN_HELP, a branch in the entry and a word of the feature that owns it
// (feature-list.ts); a new verb belongs to its noun's own parser, never here.
//
// `session` is the old name of `pane`, kept so a skill written against the session command reads
// the same with `dashboard` in front of it.

export type Noun = 'board' | 'pane' | 'project' | 'pr' | 'docs' | 'budget' | 'workers' | 'browser' | 'job' | 'message' | 'feedback' | 'page' | 'mcp' | 'app' | 'profile' | 'agent' | 'guide';

export const NOUNS = new Map<string, Noun>([
  ['board', 'board'],
  ['pane', 'pane'],
  ['session', 'pane'],
  ['project', 'project'],
  ['pr', 'pr'],
  ['docs', 'docs'],
  ['budget', 'budget'],
  ['workers', 'workers'],
  ['browser', 'browser'],
  ['job', 'job'],
  ['message', 'message'],
  ['feedback', 'feedback'],
  ['page', 'page'],
  ['mcp', 'mcp'],
  ['app', 'app'],
  ['profile', 'profile'],
  ['guide', 'guide'],
  // Left out of the usage: a way to try sessions over ACP until they have a screen.
  ['agent', 'agent'],
]);

export const DASHBOARD_USAGE = `dashboard — drive the Dashboard app from any terminal

Dashboard is a desktop app with one page per project: a main Claude session, the worker panes it
dispatches into, an editor and a kanban board kept in the project's .dashboard/board folder.

  dashboard --version           the installed build's stamp, version+commit; never starts the app
  dashboard board <command>     read and change a project's board
  dashboard pane <command>      claim a worker pane, start Claude in it, type into it, release it
  dashboard project <command>   list, add, change, open, close and switch to the projects in ~/.dashboard/projects.yaml
  dashboard pr wait <n>         wait for a pull request's checks on its head commit
  dashboard pr land <n>         wait for a pull request's checks, then merge the commit they passed on
  dashboard docs <command>      the next docs id free for a feature, past the base branch and open pull requests
  dashboard budget [<flags>]    the 7-day usage against the cap or daily pace you set once; exits 1 at it
  dashboard workers [<flags>]   what the sessions a main starts run on; --model and --effort set the defaults, --every-model puts all on one
  dashboard profile <command>   which agent does what: your profiles, and what a start would use and why
  dashboard browser <command>   open, read, screenshot and click in the project's browser tabs, from a pane but for browser proxy
  dashboard job <command>       queue a whole test suite, build, typecheck or lint to the app's machine-wide jobs, from a pane
  dashboard message send <session> "<text>"  write to another session, of this project or any other, from a session
  dashboard feedback <text>     tell the app what got in your way; feedback list reads what agents and the app recorded
  dashboard page check <file>   check a manager page in ~/.dashboard/pages, each Markdoc error on its line
  dashboard guide [<topic>]     how an agent uses one part of the app: the board, the sandbox, the manager's pages
  dashboard mcp                 serve these commands as MCP tools on stdin and stdout
  dashboard app restart         restart the running app onto the build installed over it, on the person's yes only
  dashboard <noun> --help       what a noun takes
  dashboard --<app flag>        start the app with that flag (--remote), or hand it to the running one

pane, board ship, a board move into a column with an instruction, and project open, close and focus
need the running app and start it when none answers; every other board verb and move, and project
find, init, add, set and remove, work on files alone; project list asks the app what is open and
never starts it; pr needs only gh, docs git and gh or glab, budget, workers, profile, guide and page nothing. Outside a pane the command does not know which project you
mean: board uses the folder you are in, or --project <name>; pane claim needs --project.`;

const NOUN_HELP: Record<Noun, string | null> = {
  // Its program prints it, since it names a setting.
  message: null,
  board: `dashboard board — the kanban board of a project, kept in its .dashboard/board folder

The board of the folder you are in, or of the git repository it is in; --project <name|aka> names one
from ~/.dashboard/projects.yaml instead. The app redraws it as soon as its files change. The words
after \`board\` are these:

${BOARD_USAGE}`,
  pane: `dashboard pane — the terminal panes of a project open in the app

A pane id is <page>:<pane>, as claim and list print it. Outside a pane, claim needs --project to say
which project; run, send and release take the id claim printed. The words after \`pane\` are these:

${SESSION_USAGE}`,
  project: `dashboard project — the projects in ~/.dashboard/projects.yaml, by name

list marks the ones the running app has open; with the app closed none is marked. open, close and
focus need the running app.
add, set and remove change the file; when you learn a project's deploy, site or other name the file
lacks, record it with set.
The words after \`project\` are these:

${PROJECT_USAGE}`,
  pr: `dashboard pr — a pull request of a project, through gh

Needs no app. The words after \`pr\` are these:

${PULL_REQUEST_USAGE}`,
  docs: `dashboard ${DOCS_USAGE}`,
  budget: `dashboard ${BUDGET_USAGE}`,
  workers: `dashboard ${WORKERS_USAGE}`,
  browser: `dashboard browser — the browser tabs of a project open in the app, driven by the agent in a pane

Only in a pane, but for proxy: a tab is held by the pane that opened or claimed it. The words after \`browser\` are these:

${BROWSER_USAGE}`,
  job: `dashboard job — the app's machine-wide queue of heavy runs, from a pane

Only in a pane: a job's result is typed into the session of the pane that registered it. The words
after \`job\` are these:

${JOB_USAGE}`,
  feedback: `dashboard ${FEEDBACK_USAGE}`,
  page: `dashboard ${PAGE_USAGE}`,
  mcp: `dashboard mcp — the commands above as MCP tools, over stdio

Every Claude screen the app starts has it as the dashboard server. Each tool runs this command with
its words, so it answers and refuses as the command does; a screenshot answers with the picture.
Outside the app: claude mcp add dashboard -- dashboard mcp. board, project, budget and workers work there;
pane, job and message need a pane's environment.`,
  app: `dashboard ${APP_USAGE}`,
  agent: `dashboard ${AGENT_USAGE}`,
  profile: `dashboard ${PROFILE_USAGE}`,
  guide: `dashboard ${GUIDE_USAGE}`,
};

export const HELP = new Set(['--help', '-h', 'help']);

// `app` is the app's own command line, flags such as --remote, which the app reads at launch and a
// running app reads from a second launch (launch-gate.ts). No words is the usage, not the app: an agent
// running bare `dashboard` to learn it brought the app to the front over whatever the user was doing.
// `version` is the stamp built into this file (__BUILD_VERSION__), the installed build's own.
export type Route =
  | { kind: 'program'; noun: Noun; commandArguments: string[] }
  | { kind: 'help'; text: string }
  | { kind: 'version' }
  | { kind: 'app'; appArguments: string[] }
  | { kind: 'refused'; message: string };

// A noun's line is known by its two-space indent, so each has to stay on one line.
function usageFor(project: string | null): string {
  return DASHBOARD_USAGE.split('\n').filter((line) => {
    const noun = NOUNS.get(/^ {2}dashboard (\S+)/.exec(line)?.[1] ?? '');
    return noun === undefined || isCommandOn(noun, project);
  }).join('\n');
}

// `project` is the folder of the project whose pane it runs in, null outside one. A noun its features
// have turned off is refused in the one line, its help too.
export function routeDashboardCommand(commandArguments: readonly string[], project: string | null): Route {
  const [word, ...rest] = commandArguments;
  if (word === undefined || HELP.has(word)) return { kind: 'help', text: usageFor(project) };
  if (word === '--version' && rest.length === 0) return { kind: 'version' };
  if (word.startsWith('--')) return { kind: 'app', appArguments: [...commandArguments] };
  const noun = NOUNS.get(word);
  if (noun === undefined) return { kind: 'refused', message: `no such noun: ${word}\n\n${usageFor(project)}` };
  const refusal = commandRefusal(noun, project);
  if (refusal !== null) return { kind: 'refused', message: refusal };
  const help = NOUN_HELP[noun];
  if (help !== null && rest.length === 1 && HELP.has(rest[0])) return { kind: 'help', text: help };
  return { kind: 'program', noun, commandArguments: rest };
}
