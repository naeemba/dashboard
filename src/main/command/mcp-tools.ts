import { PRIORITIES } from '../../shared/board/board';
import { COLUMN_TYPES } from '../../shared/board/column-type';
import { actionByName, defaultBinding } from '../../shared/keys/actions';
import { FRICTION_KINDS, FRICTION_LEVELS } from '../../shared/friction/friction-entry';
import { ID_KINDS } from './docs-cli';
import { EFFORTS, PERMISSION_MODES } from '../../shared/workers/worker-choice';
import { guideLines, isCommandOn, isGuideOn } from '../../shared/features/features';

// The `dashboard` command's verbs as MCP tools, served by `dashboard mcp` (mcp-server.ts). A tool is
// the command's words and its typed parameters turned back into them: a call runs the same program
// the command line runs, so every parser, refusal and action stays where it is (command-decision-8).
//
// A new verb is a row here as well as in its noun's usage, or a line in COMMAND_ONLY saying why it
// has no tool; mcp-tools.test.ts reads every usage and fails on a verb that is in neither.

type ParameterType = 'string' | 'number' | 'boolean' | 'strings';

// A positional parameter is a word after the verb, in the order listed, `strings` a word for each
// item and so the last, or followed only by a word the command reads off the end; a flag is
// `--<name>`, a boolean one a switch, `strings` the flag given once for each item.
export type ToolParameter = {
  name: string;
  type: ParameterType;
  description: string;
  flag: boolean;
  required: boolean;
  values?: readonly string[];
};

export type DashboardTool = {
  name: string;
  words: readonly string[];
  description: string;
  parameters: readonly ToolParameter[];
  // Run without asking, as the command's own Bash rule is (appSessionSettings in workers/dispatch.ts).
  allowed: boolean;
  // Prints a PNG's path, which the tool answers with the picture itself.
  image?: boolean;
};

const word = (name: string, description: string, type: ParameterType = 'string'): ToolParameter =>
  ({ name, type, description, flag: false, required: true });
const optionalWord = (name: string, description: string): ToolParameter =>
  ({ name, type: 'string', description, flag: false, required: false });
const flag = (name: string, description: string, type: ParameterType = 'string', values?: readonly string[]): ToolParameter =>
  ({ name, type, description, flag: true, required: false, values });

const PROJECT = flag('project', 'a project name or aka from ~/.dashboard/projects.yaml');
const CARD = word('id', 'card id, or any start of it only one card has');
const PANE = word('id', 'pane id <page>:<pane>, as pane_claim prints it');
const NAME = flag('name', 'what the pane is called on its bar and in pane_list; the card title or prompt\'s first words when left out');
const FROM = flag('from', 'with worktree: the branch to work on, or commit to stand detached at, rather than a new branch off the base');
const TAB = word('tab', 'tab id, as browser_open or browser_tabs prints it', 'number');
// open's and go's address, which a file may be: no server to start for a page of your own.
const LOCAL_OR_WEB = 'address, or a file to open: an .html (with the files beside it), an image, a PDF, or a folder of images as a gallery, as /path, ~/path or file:///path, whole: a relative one is read from the folder the session started in';
const REF = word('ref', 'a ref from browser_snapshot, such as e3');
// browser read's flags, which open and go take too.
const READ_FLAGS = [
  flag('max-tokens', 'cut at this many', 'number'), flag('selector', 'read only this CSS selector'),
  flag('scroll', 'scroll down first, so sections a page loads on scrolling (a LinkedIn profile\'s) are read', 'boolean'),
  flag('find', 'only the blocks that match this text, or /regex/, any case, each under its heading with a block either side'),
];
const READ = flag('read', 'once loaded, the page\'s main content as markdown under the answer, as browser_read prints it', 'boolean');
const PRIORITY = flag('priority', 'priority', 'string', PRIORITIES);
const NOTES = flag('notes', 'replaces the description');
const MILESTONE = flag('milestone', 'the milestone it is planned for: 2.85, or v3/beta under v3');
// What a worker it starts runs on; left out, settings workers.model and workers.effort, and auto mode;
// settings workers.everyModel replaces the model.
const CHOICE = [
  flag('model', 'the model the worker runs on, a name or an alias such as opus'),
  flag('effort', 'the worker\'s effort', 'string', EFFORTS),
  flag('mode', 'the worker\'s permission mode, auto when left out; with default or plan each call that would ask is refused instead', 'string', PERMISSION_MODES),
];

const ON_OR_OFF = ['on', 'off'];
const MODEL_OR_NONE = 'a model\'s name or alias, such as fable, or none';

const tool = (
  words: string, description: string, parameters: ToolParameter[], allowed = true, image = false,
): DashboardTool => ({ name: words.replaceAll(' ', '_'), words: words.split(' '), description, parameters, allowed, image });

export const DASHBOARD_TOOLS: readonly DashboardTool[] = [
  tool('board list', 'Cards on the board, the finished and cancelled columns left out unless all or column names them', [
    flag('all', 'every column', 'boolean'), flag('column', 'only this column'), flag('milestone', 'only this milestone\'s cards, a parent\'s children\'s too'), PROJECT]),
  // `id` beside `ids`, as every other card tool takes one: a session called it with `{ "id": … }` and
  // was told show needs a card id (2026-12-07).
  tool('board show', 'Cards in full: description, subtasks, trail; brief for each one\'s list line and the head of its description', [
    { ...CARD, required: false }, { ...word('ids', 'card ids, or any start of each only one card has', 'strings'), required: false },
    flag('brief', 'a few lines a card', 'boolean'), PROJECT]),
  tool('board add', 'Add a card; prints its id, which board_ship and board_move then take: call them after this answers, never in the same batch', [
    word('title', 'title'), flag('column', 'column, Backlog when left out, or the first not started one on a board without it'), PRIORITY, NOTES, MILESTONE, PROJECT]),
  tool('board move', 'Move a card; into Ship ships it, into Review starts its review, into a column with an instruction starts an agent on it, the cancelled column for one not to be done. Refused while a column\'s run is on the card', [
    CARD, word('column', 'column name'), PROJECT]),
  tool('board ship', 'Ship a card to an agent in its own worktree, answering its branch and pane, or queue it while the worker cap is full, its main told the pane when it starts; a ship answers once packages are installed, minutes', [
    CARD, flag('first', 'at the head of the queue, behind any queued review', 'boolean'), flag('after', 'held until this card is finished or cancelled'), ...CHOICE, PROJECT]),
  tool('board review', 'Start a card\'s review loop', [CARD, PROJECT]),
  tool('board result', 'Report how your run of a column\'s instruction ended, once, or ask the person a question it cannot go on without; only for the agent that a column started', [
    CARD, word('result', 'pass, fail or question'), word('reason', 'a sentence or two, put on the card for whoever has it next; for a question, the question'), PROJECT]),
  tool('board set', 'Change a card\'s fields; an empty branch, pull-request, assignee, agent or milestone clears it', [
    CARD, flag('title', 'renames the card'), flag('branch', 'branch'), flag('pull-request', 'pull request number'),
    flag('assignee', 'the person working it'), flag('agent', 'the agent working it: main or a pane\'s name'), PRIORITY, NOTES, MILESTONE, PROJECT]),
  tool('board column set', 'Set up a column, only the fields given, or add one the board does not have; only for main. An empty instruction, agent, model, working, pass or fail clears it; a pull request switch takes on or off. The person is shown a new instruction before its first run', [
    word('column', 'column name'), flag('name', 'renames the column'), flag('after', 'the column it stands right of, empty for the first place'),
    flag('type', 'what a card in it is', 'string', COLUMN_TYPES), flag('instruction', 'what an agent is told to do with each card that enters: a skill to run, or the work in plain words'),
    flag('agent', 'the agent that runs it, such as claude; the project\'s own for workers when empty'), flag('model', 'a model of that agent'),
    flag('working', 'the column a card sits in while the agent works'), flag('pass', 'the column a card goes to on a pass'), flag('fail', 'the column a card goes to on a fail'),
    flag('pull-request-opened', 'cards come here when their pull request opens; taken from the column that has it', 'string', ON_OR_OFF),
    flag('pull-request-merged', 'the same when it merges', 'string', ON_OR_OFF), flag('pull-request-closed', 'the same when it is closed unmerged', 'string', ON_OR_OFF), PROJECT]),
  tool('board comment', 'Append to a card\'s trail; the way to record what you found', [CARD, word('text', 'the comment'), PROJECT]),

  tool('pane start', 'Start Claude on the task in a worker pane it claims, now, or queued while the worker cap is full; card and worktree answer once packages are installed', [
    word('prompt', 'the task'), flag('project', 'on that project\'s page, opening the project; refused to a project\'s main for another project'), flag('card', 'run in the worktree this card was shipped into'),
    flag('worktree', 'run in a throwaway worktree', 'boolean'), FROM, flag('in', 'run in this existing folder'),
    flag('terminal', 'Claude Code in the pane\'s terminal rather than a screen', 'boolean'),
    flag('agent', 'an agent of the worker profile, in the sandbox', 'boolean'),
    flag('screen', 'a Claude screen, where the terminal is the default', 'boolean'), NAME,
    flag('first', 'at the head of the queue, behind any queued review', 'boolean'), flag('after', 'held until this card is finished or cancelled'), ...CHOICE]),
  tool('pane queue', 'What is queued for a worker slot, in order, each with why it waits, and what holds them all; with a queue id, where that one went, the pane it started in included', [
    optionalWord('queue-id', 'queue id, as pane_start or board_ship printed it')]),
  tool('pane unqueue', 'Withdraw a queued start', [word('queue-id', 'queue id, as pane_start or pane_queue prints it')]),
  tool('pane claim', 'Open a worker pane; prints its id', [flag('project', 'open it on that project\'s page, opening the project')]),
  tool('pane run', 'Start Claude in a claimed pane with the prompt; worktree and card answer once packages are installed', [
    PANE, word('prompt', 'the task'), flag('card', 'run in the worktree this card was shipped into'),
    flag('worktree', 'run in a throwaway worktree', 'boolean'), FROM, flag('in', 'run in this existing folder'),
    flag('terminal', 'Claude Code in the pane\'s terminal rather than a screen', 'boolean'),
    flag('agent', 'an agent of the worker profile, in the sandbox', 'boolean'),
    flag('screen', 'a Claude screen, where the terminal is the default', 'boolean'), NAME, ...CHOICE]),
  tool('pane list', 'Every pane and whether its worker is running, blocked or done', [
    flag('all', 'every open project', 'boolean'), flag('reports', 'with the end of each last message', 'boolean')]),
  tool('pane send', 'Type text into a pane and press Enter, or hand it to a screen as its next prompt; /model, /effort and /fast ask no report', [PANE, word('text', 'the text')]),
  tool('pane model', 'Move a running worker onto another model, keeping its conversation', [PANE, word('name', 'model name or alias, like opus')]),
  tool('pane status', 'Each pane with its card, branch, pull request, CI and last message, then open pull requests no pane holds; the call after a compaction', []),
  tool('pane report', 'A worker\'s line from pane_list and its last message', [PANE]),
  tool('pane release', 'Close a worker\'s pane now', [PANE]),
  tool('pane finish', 'Release a worker whose card is finished or cancelled or whose branch merged; refused otherwise', [PANE]),

  tool('project list', 'Every project in ~/.dashboard/projects.yaml, open ones marked', []),
  tool('project find', 'Projects whose name, aka or about match the word', [word('word', 'what to look for')]),
  tool('project add', 'List a folder as a project', [
    word('path', 'the folder'), flag('name', 'name'), flag('aka', 'other names, comma separated'),
    flag('site', 'url'), flag('about', 'one line')], false),
  tool('project set', 'Change a project; aka adds names, deploy adds or changes one by name, site, about and worktrees replace, base sets the branch work is cut from', [
    word('name', 'name or aka'), flag('aka', 'names to add, comma separated'), flag('site', 'url'), flag('about', 'one line'),
    flag('base', 'the branch work is cut from, set as <remote>/HEAD, when HEAD, main or master is not it'),
    flag('worktrees', 'the folder new worktrees go in, relative to the project (.worktrees) or absolute'),
    flag('deploy', 'name=<n>,role=<r>,address=<a>, one per deploy', 'strings'),
    flag('clear', 'aka, site, about, worktrees or deploy', 'strings')], false),
  tool('project open', 'Open a project in the app with its main session', [word('name', 'name or aka')], false),
  tool('project close', 'Close a project; refused while any of its panes runs something', [word('name', 'name or aka')], false),
  tool('project focus', 'Bring the app to the front on a project\'s page', [word('name', 'name or aka')], false),

  tool('budget', 'The 7-day usage against the weekly cap or today\'s pace; an error at or over it, or when the reading is stale', []),
  tool('workers', 'What the sessions a main starts run on, and the defaults: model and effort for a start that names none, every-model for every worker, review round, resume and subagent past a typed model; each from the next start, no restart, none clears it', [
    flag('model', MODEL_OR_NONE), flag('effort', `one of ${EFFORTS.join(', ')}, or none`), flag('every-model', MODEL_OR_NONE)], false),
  { name: 'version', words: ['--version'], description: 'The installed Dashboard build, version+commit', parameters: [], allowed: true },

  tool('docs next-id', 'The next docs id free for a feature, past every one on the base branch and in the open pull requests; number a new decision or rule with it', [
    word('feature', 'the feature folder under docs/, such as board'),
    { ...word('kind', 'which kind of id'), values: ID_KINDS }, PROJECT]),

  tool('browser open', 'Open a tab you hold in the project\'s browser; prints its id once its page loads, or refuses with why it failed to load; read or any read flag prints the page under it', [
    word('url', LOCAL_OR_WEB), PROJECT, READ, ...READ_FLAGS]),
  tool('browser tabs', 'Every tab: id, who holds it, address, title', [PROJECT]),
  tool('browser claim', 'Hold a tab the user opened', [TAB]),
  tool('browser release', 'Hand a tab back to the user', [TAB]),
  tool('browser close', 'Close a tab you hold and are done with', [TAB]),
  tool('browser go', 'Load an address in a tab; answers once it loads, or refuses with why it failed to load; read or any read flag prints the page under it', [
    TAB, word('url', LOCAL_OR_WEB), READ, ...READ_FLAGS]),
  tool('browser back', 'Go back in a tab', [TAB]),
  tool('browser forward', 'Go forward in a tab', [TAB]),
  tool('browser reload', 'Reload a tab', [TAB]),
  tool('browser resize', 'Lay the page out at a size', [TAB, word('size', '<width>x<height>, such as 390x844 for a phone')]),
  tool('browser reset', 'Lay the page out at the view\'s own size again', [TAB]),
  tool('browser read', 'The page\'s main content as markdown, with its token estimate; find for one fact rather than the whole page, selector for one part, scroll for what loads on scrolling', [TAB, ...READ_FLAGS]),
  tool('browser screenshot', 'A picture of the page', [
    TAB, flag('full', 'the whole page, not only the view', 'boolean'), flag('element', 'only this CSS selector')], true, true),
  tool('browser snapshot', 'What can be clicked or typed in, every frame\'s included, each with a ref, under its section, with required fields still empty named last; selector or near for one region, at its own size', [
    TAB, flag('selector', 'only what is inside the element this CSS selector matches'), flag('near', 'only the section this ref is in, such as e12')]),
  tool('browser click', 'Click a ref; answers what changed on the page, with refs, so no snapshot is needed after it', [TAB, REF]),
  tool('browser type', 'Type at the end of what a field holds, or with no ref at the caret of the focused element, such as an editor a click put the caret in; answers what changed on the page, with refs, so no snapshot is needed after it', [
    TAB, optionalWord('ref', 'the field to type into; left out, the focused element'),
    { ...flag('text', 'what to type'), required: true }]),
  tool('browser press', 'Press Enter, Tab, Escape, an arrow or one character, in a ref or the page; answers what changed on the page, with refs', [
    TAB, word('key', 'the key'), optionalWord('ref', 'the ref to press it in')]),
  tool('browser upload', 'Set an <input type=file>\'s files, as the file dialog would: a form\'s CV; on a button, answer the file chooser its click opens', [
    TAB, REF, word('files', 'each file\'s path, whole or from the session\'s folder; more than one only when the input takes many', 'strings')]),
  tool('browser eval', 'Run JavaScript in the page: pass code inline, file only for a long script, never a file written first for a few lines; runs in a block of its own and prints its last expression\'s value, a promise awaited, or saves a long one to a file and prints the path and its head', [
    TAB, optionalWord('file', 'path of a .js file to run, only for a long script'), flag('code', 'the JavaScript to run, inline: the way for anything short'),
    flag('wait-for', 'run once this CSS selector matches'), flag('until', 'run once this JavaScript expression is true, looked at every tenth of a second'),
    flag('timeout', 'seconds, up to 120, each wait and then the script take at most: waits 10 unless set, the script 15 or more', 'number'), flag('out', 'always write the answer to this file, and print its path'),
    flag('frame', 'run it in this frame of the page, as the last snapshot names it: f1')]),
  tool('browser console', 'The last errors the page logged', [TAB]),
  tool('browser network', 'The last requests that failed', [TAB]),
  tool('browser proxy', 'The proxy every project\'s browser sends the hosts it lists through, every other site direct: shown, set (server and hosts, replacing it) or cleared; used at once', [
    { ...optionalWord('change', 'set or clear; left out, the proxy in force is shown'), values: ['set', 'clear'] },
    optionalWord('server', 'with set: socks5://, socks4://, http:// or https:// and host:port, like socks5://127.0.0.1:1080'),
    { ...word('hosts', 'with set: each host to send through it; *.x is x and every host under it', 'strings'), required: false }], false),

  // Not allowed here: an allow would skip auto mode's verdict on a command that is no known check (jobs-decision-16).
  tool('job run', 'Register a whole test suite, build, typecheck or lint, or any other heavy command that ends, with the app\'s machine-wide queue, to run in this session\'s folder; answers its id at once. End your turn: its result is typed into this session. A subagent runs `job run --wait` in Bash instead', [
    word('command', 'the command, as you would type it in Bash')], false),
  tool('job list', 'The job queue: running, queued with why each waits, the latest done', []),
  tool('job cancel', 'Withdraw a queued job or stop a running one', [word('id', 'job id, as job_run or job_list prints it')]),

  tool('message send', 'Write to another session, of this project or any other: it is given the text at once, into its running turn or after it, and told it is from this session. The main of a closed project gets it when the project opens', [
    word('session', 'the session\'s name: main-<project>, or <project>-terminal-<n> for a worker'), word('text', 'what to say')]),

  tool('feedback', 'Tell the app what got in your way: a dashboard command that confused you, refused what you believe was right, or lacked something you needed; never progress notes', [
    word('text', 'what happened and what you needed'),
    flag('level', 'info (default) a suggestion or wish, warn confusing or wrongly refused and worked around, error broken and stopped the work', 'string', FRICTION_LEVELS)]),
  tool('feedback list', 'The friction log: agents\' feedback and the app\'s refusals and failures, the newest 50, each with its id and triage, with counts per level, kind and triage over all', [
    flag('new', 'only entries not yet linked to a card or handled', 'boolean'),
    flag('since', 'only entries from this date (local) or time on'), flag('level', 'only this level', 'string', FRICTION_LEVELS),
    flag('kind', 'only this kind', 'string', FRICTION_KINDS), flag('project', 'only this project, by path or folder name'),
    flag('limit', 'how many of the newest to print, 50 unless set', 'number')]),
  tool('feedback link', 'Link friction entries, and every repeat of each, to a card; once the card is finished, they count as handled', [
    word('entries', 'entry ids, as feedback_list prints them', 'strings'), word('card', 'card id, or any start of it only one card has'), PROJECT]),
  tool('page check', 'Check a manager page against the page format: each Markdoc error with its line, or ok; run it after writing a page in ~/.dashboard/pages', [
    word('file', 'the page, a name in ~/.dashboard/pages such as general.md, or a path')]),
  tool('feedback handled', 'Tick friction entries, and every repeat of each, as handled', [word('entries', 'entry ids, as feedback_list prints them', 'strings')]),
];

// pr land and pr wait wait on CI for as long as it takes, longer than a tool call should hold a session.
const LAND_IN_BASH = 'run `node "$DASHBOARD_COMMAND" pr land <n>` in Bash in the background';
const WAIT_IN_BASH = 'run `node "$DASHBOARD_COMMAND" pr wait <n>` in Bash in the background';

// The verbs that stay the command's alone, by `<noun> <verb>` as the usage spells them, and why.
export const COMMAND_ONLY: Record<string, string> = {
  'board guard': 'a hook, reading its input on stdin',
  'pane notify': 'a hook a worker\'s settings call',
  'pane failed': 'a hook every session the app starts calls',
  'pane landed': 'what pr land and a board move into a finished or cancelled column run themselves',
  'pane conflicted': 'what pr land runs itself when a pull request conflicts',
  'pane held': 'what the worktree guard asks itself when it refuses an edit in another worktree',
  'pane ci': 'what pr wait and pr land run themselves around their wait on CI',
  'project init': 'written once, on a machine with no projects.yaml',
  'project remove': 'rare, and asked for by a person',
  'pr land': LAND_IN_BASH,
  'pr wait': WAIT_IN_BASH,
  // A GitHub outage holds each for as long as RETRY_WAITS_MS lasts, longer than a tool call should.
  'pr create': 'run in Bash, with gh pr create\'s flags',
  'pr ready': 'run in Bash',
  'pr comment': 'run in Bash',
  'profile list': 'nothing starts through a profile yet, so it is for the person who writes them',
  'profile which': 'nothing starts through a profile yet, so it is for the person who writes them',
  'app restart': 'restarts the app every session runs in, only on the person\'s yes in that conversation',
};

// The key that shows the project's browser, as the keys table binds it before any settings file.
const browserMode = actionByName('mode-browser');
const BROWSER_KEY = browserMode === undefined ? null : defaultBinding(browserMode, process.platform === 'darwin');
const IN_BROWSER = BROWSER_KEY === null ? 'in the project\'s browser' : `in the project's browser (${BROWSER_KEY} by default)`;

// Said by both the server's instructions and the dashboard-browser skill, so the two never disagree.
export const BROWSER_SIGN_IN = 'A page that asks for a sign-in is signed in once, by the person,'
  + ` ${IN_BROWSER}, and stays signed in for that project: ask them for that rather than switching to`
  + ' Claude in Chrome, and never type a password yourself.';
export const CHROME_STAYS = 'Claude in Chrome stays the right one when the page needs the person\'s own Chrome'
  + ' profile or one of its extensions, or the person asks for Chrome; Playwright when the person asks for it'
  + ' or the project\'s own tests run on it.';

export const MCP_SERVER_NAME = 'dashboard';

// The one ToolSearch query that loads every browser tool, which a session loading them one at a time
// spent ten calls on.
export const BROWSER_TOOL_SEARCH = `select:${DASHBOARD_TOOLS.filter((each) => each.name.startsWith('browser_'))
  .map((each) => `mcp__${MCP_SERVER_NAME}__${each.name}`).join(',')}`;

// The sentence main's prompt and every worker's system prompt give it in, beside the line sending them
// to the browser.
export const LOAD_BROWSER_TOOLS = `Load the browser_ tools in one ToolSearch call: ${BROWSER_TOOL_SEARCH}.`;

// What the server tells every session about itself, once, and when its browser is the one to reach
// for: the retro that asked for this found every page check done in Playwright or Claude in Chrome,
// and one sentence did not change that, so the browser has a when-to-use block of its own and the
// skill holds the steps (browser-decision-8).
const BROWSER_GUIDE = 'WHEN TO USE the browser_ tools, instead of Claude in Chrome (mcp__claude-in-chrome__*) or Playwright'
  + ' (mcp__plugin_playwright_*): each project\'s browser keeps its own sign-ins, browser_eval runs code or a script file'
  + ' of any length and prints its answer, or saves a long one to a file, and browser_screenshot answers with the picture.'
  + '\n- reading any web page: a job board, LinkedIn, a company\'s site, docs, an issue or pull request'
  + '\n- scraping or extracting from a page: browser_eval its code, or a script file for a long one'
  + '\n- checking a frontend or layout change, at a phone\'s width with browser_resize'
  + '\n- a screenshot of a page, for a pull request or to look at it'
  + '\n- filling in or clicking through a page: browser_snapshot, then browser_click and browser_type, and'
  + ' browser_upload for a file such as a CV; leave the filled form in its tab for the person to review and'
  + ' submit, and never press Submit unless told'
  + `\nRead the dashboard-browser skill first. ${LOAD_BROWSER_TOOLS}`
  + `\n${BROWSER_SIGN_IN} ${CHROME_STAYS}`;

export const serverInstructions = (project: string | null): string => [
  `The Dashboard app this session runs in: its board, its worker panes${isGuideOn('web-pages', project) ? ', its projects and its browser' : ' and its projects'}.`
    + ` To land a pull request, ${LAND_IN_BASH}; to wait on its CI without merging, ${WAIT_IN_BASH}.`,
  ...guideLines('web-pages', project, BROWSER_GUIDE),
].join('\n\n');

export const toolsFor = (project: string | null): DashboardTool[] => DASHBOARD_TOOLS.filter((each) => isCommandOn(each.words[0], project));

export function toolNamed(name: string): DashboardTool | undefined {
  return DASHBOARD_TOOLS.find((each) => each.name === name);
}

// The command line a call stands for. A required word left out is left out here too, so the noun's
// own parser refuses it in its own words.
export function toolArguments(chosen: DashboardTool, input: Record<string, unknown>): string[] {
  const words = [...chosen.words];
  const flags: string[] = [];
  for (const parameter of chosen.parameters) {
    const value = input[parameter.name];
    if (value === undefined || value === null || value === false) continue;
    if (!parameter.flag) words.push(...(Array.isArray(value) ? value : [value]).map(String));
    else if (parameter.type === 'boolean') flags.push(`--${parameter.name}`);
    else if (Array.isArray(value)) flags.push(...value.flatMap((item) => [`--${parameter.name}`, String(item)]));
    else flags.push(`--${parameter.name}`, String(value));
  }
  return [...words, ...flags];
}

const SCHEMA_TYPES: Record<ParameterType, object> = {
  string: { type: 'string' },
  number: { type: 'number' },
  boolean: { type: 'boolean' },
  strings: { type: 'array', items: { type: 'string' } },
};

export function inputSchema(chosen: DashboardTool): object {
  return {
    type: 'object',
    properties: Object.fromEntries(chosen.parameters.map((parameter) => [parameter.name, {
      ...SCHEMA_TYPES[parameter.type],
      description: parameter.description,
      ...(parameter.values ? { enum: parameter.values } : {}),
    }])),
    required: chosen.parameters.filter((parameter) => parameter.required).map((parameter) => parameter.name),
    additionalProperties: false,
  };
}

// Each tool a session the app starts may call without asking, as permission rules.
export function allowedToolRules(): string[] {
  return DASHBOARD_TOOLS.filter((each) => each.allowed).map((each) => `mcp__${MCP_SERVER_NAME}__${each.name}`);
}

// The server as a session's MCP configuration. Its environment is the session's own, which carries the
// pane, project and socket every command run from a pane reads.
export function mcpServerConfiguration(commandFile: string): { type: 'stdio'; command: string; args: string[] } {
  return { type: 'stdio', command: 'node', args: [commandFile, 'mcp'] };
}
