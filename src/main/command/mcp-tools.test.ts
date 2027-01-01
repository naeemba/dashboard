import { describe, expect, it } from 'vitest';
import { USAGE as BOARD_USAGE } from '../board/board-usage';
import { BROWSER_USAGE } from '../browser/browser-cli';
import { PROJECT_USAGE } from '../projects/project-cli';
import { SESSION_USAGE } from '../workers/session-cli';
import { BUDGET_USAGE } from './budget-cli';
import { WORKERS_USAGE } from './workers-cli';
import { messageUsage } from '../messages/message-cli';
import { JOB_USAGE } from '../jobs/job-cli';
import { FEEDBACK_USAGE } from '../friction/feedback-cli';
import { PULL_REQUEST_USAGE } from './pull-request-cli';
import { DOCS_USAGE } from './docs-cli';
import { APP_USAGE } from './app-cli';
import { PAGE_USAGE } from '../pages/page-cli';
import { PROFILE_USAGE } from '../agents/profiles/profile-cli';
import { allowedToolRules, COMMAND_ONLY, DASHBOARD_TOOLS, inputSchema, toolArguments, toolNamed, type DashboardTool } from './mcp-tools';

const named = (name: string) => {
  const found = toolNamed(name);
  if (found === undefined) throw new Error(`no tool ${name}`);
  return found;
};

describe('toolArguments', () => {
  it('puts the words in order, then each flag given, a switch bare and a list once an item', () => {
    expect(toolArguments(named('board_add'), { title: 'Fix it', priority: 'high', notes: 'why' }))
      .toEqual(['board', 'add', 'Fix it', '--priority', 'high', '--notes', 'why']);
    expect(toolArguments(named('pane_run'), { id: '2:3', prompt: 'do it', worktree: true, terminal: false }))
      .toEqual(['pane', 'run', '2:3', 'do it', '--worktree']);
    expect(toolArguments(named('project_set'), { name: 'x', deploy: ['name=a,role=b,address=c', 'name=d'], clear: ['site'] }))
      .toEqual(['project', 'set', 'x', '--deploy', 'name=a,role=b,address=c', '--deploy', 'name=d', '--clear', 'site']);
    expect(toolArguments(named('browser_read'), { tab: 3, 'max-tokens': 500 })).toEqual(['browser', 'read', '3', '--max-tokens', '500']);
    expect(toolArguments(named('browser_upload'), { tab: 3, ref: 'e4', files: ['cv.pdf', 'letter.pdf'] }))
      .toEqual(['browser', 'upload', '3', 'e4', 'cv.pdf', 'letter.pdf']);
    expect(toolArguments(named('browser_proxy'), { change: 'set', server: 'socks5://127.0.0.1:1055', hosts: ['a.com', '*.b.com'] }))
      .toEqual(['browser', 'proxy', 'set', 'socks5://127.0.0.1:1055', 'a.com', '*.b.com']);
    expect(toolArguments(named('browser_proxy'), {})).toEqual(['browser', 'proxy']);
    expect(toolArguments(named('version'), {})).toEqual(['--version']);
  });

  // The noun's parser refuses it, in the words the command line gets.
  it('leaves a missing word out rather than refusing it itself', () => {
    expect(toolArguments(named('board_move'), { id: 'abc' })).toEqual(['board', 'move', 'abc']);
    expect(toolArguments(named('browser_press'), { tab: 1, key: 'Enter' })).toEqual(['browser', 'press', '1', 'Enter']);
    expect(toolArguments(named('browser_type'), { tab: 1, text: 'e4' })).toEqual(['browser', 'type', '1', '--text', 'e4']);
  });
});

describe('the tools against the usages', () => {
  const usages: Record<string, string> = {
    board: BOARD_USAGE, pane: SESSION_USAGE, project: PROJECT_USAGE, browser: BROWSER_USAGE, pr: PULL_REQUEST_USAGE, docs: DOCS_USAGE, budget: BUDGET_USAGE, workers: WORKERS_USAGE, job: JOB_USAGE, message: messageUsage(10), feedback: FEEDBACK_USAGE, page: PAGE_USAGE, app: APP_USAGE, profile: PROFILE_USAGE,
  };
  // `  board list ...`, `  browser back|forward|reload <tab>`: the verbs each usage lists.
  const usageVerbs = Object.entries(usages).flatMap(([noun, usage]) => [...usage.matchAll(new RegExp(`^  ${noun} ([a-z][a-z|-]*)`, 'gm'))]
    .flatMap((match) => match[1].split('|').map((verb) => `${noun} ${verb}`)));

  // `board column set` is of the verb `column`.
  const verbOf = ({ words }: DashboardTool) => words.slice(0, 2).join(' ');

  it('has a tool for every verb a usage lists, or says why the command keeps it', () => {
    const tools = new Set(DASHBOARD_TOOLS.map(verbOf));
    expect(usageVerbs.filter((verb) => !tools.has(verb) && !(verb in COMMAND_ONLY))).toEqual([]);
    expect(Object.keys(COMMAND_ONLY).filter((verb) => !usageVerbs.includes(verb))).toEqual([]);
  });

  // A verb's usage runs from its `  <noun> <verb>` line to the next `  <noun> ` line, so a
  // continuation line such as project set's `[--deploy ...]` counts as its own.
  const verbUsage = (noun: string, verb: string) => {
    const lines = usages[noun].split('\n');
    const isVerbLine = (line: string) => line.startsWith(`  ${noun} `);
    const start = lines.findIndex((line) => isVerbLine(line)
      && line.slice(noun.length + 3).split(/[ []/)[0].split('|').includes(verb));
    // A blank line ends it too: a noun's last verb would otherwise run on into the prose after it.
    const end = lines.findIndex((line, index) => index > start && (isVerbLine(line) || line === ''));
    return lines.slice(start, end === -1 ? undefined : end).join('\n');
  };
  // Flags a usage states in prose rather than on the verb's line.
  const statedInProse = new Set(['board --project', 'pane run --screen', 'pane start --screen']);

  it('names only verbs and flags the usages have, and every flag a verb\'s usage line lists', () => {
    // budget, workers and feedback are a noun with no verb, read whole.
    for (const each of DASHBOARD_TOOLS.filter((one) => !['version', 'budget', 'workers', 'feedback'].includes(one.name))) {
      expect(usageVerbs, each.name).toContain(verbOf(each));
      const [noun, verb] = each.words;
      for (const parameter of each.parameters.filter((one) => one.flag)) {
        if (statedInProse.has(`${noun} --${parameter.name}`) || statedInProse.has(`${noun} ${verb} --${parameter.name}`)) continue;
        expect(verbUsage(noun, verb), `${each.name} --${parameter.name}`).toContain(`--${parameter.name}`);
      }
      // The other way round: a flag the command learns is a flag its tool learns, or a session on the
      // tools cannot do what the command does (`board set --title` was added to neither at first).
      const parameters = new Set(each.parameters.map((one) => one.name));
      const flags = [...verbUsage(noun, verb).matchAll(/--([a-z-]+)/g)].map((match) => match[1]);
      expect(flags.filter((name) => !parameters.has(name)), each.name).toEqual([]);
    }
  });
});

describe('inputSchema', () => {
  it('requires the words and types each parameter', () => {
    expect(inputSchema(named('browser_press'))).toMatchObject({
      required: ['tab', 'key'],
      properties: { tab: { type: 'number' }, key: { type: 'string' }, ref: { type: 'string' } },
      additionalProperties: false,
    });
    expect(inputSchema(named('board_add'))).toMatchObject({ properties: { priority: { enum: ['urgent', 'high', 'medium', 'low'] } } });
  });

  it('takes one card as id or several as ids for board_show', () => {
    expect(inputSchema(named('board_show'))).toMatchObject({ required: [] });
    expect(toolArguments(named('board_show'), { id: 'ab12' })).toEqual(['board', 'show', 'ab12']);
    expect(toolArguments(named('board_show'), { ids: ['ab12', 'cd34'] })).toEqual(['board', 'show', 'ab12', 'cd34']);
  });
});

describe('allowedToolRules', () => {
  // A project verb that changes the file or the app was never in the command's allowed Bash rules.
  it('allows every tool but the project ones that change something', () => {
    expect(allowedToolRules()).toContain('mcp__dashboard__board_ship');
    expect(allowedToolRules()).toContain('mcp__dashboard__browser_screenshot');
    expect(allowedToolRules().filter((rule) => rule.includes('project_'))).toEqual(['mcp__dashboard__project_list', 'mcp__dashboard__project_find']);
  });

  // An allow rule would skip auto mode's verdict on a command that is no known check (jobs-decision-16).
  it('leaves job_run to the guard and auto mode', () => {
    expect(allowedToolRules()).not.toContain('mcp__dashboard__job_run');
    expect(allowedToolRules()).toContain('mcp__dashboard__job_list');
  });
});
