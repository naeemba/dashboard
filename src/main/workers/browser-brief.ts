import { CHROME_STAYS, LOAD_BROWSER_TOOLS } from '../command/mcp-tools';
import { isGuideOn } from '../../shared/features/features';
import { answered, type SessionCommand, type SessionReply } from './session-cli';

// In every worker's own system prompt (workerInstructions in dispatch.ts), not only the MCP server's
// blurb: on 2.62 two job-search workers made ~175 Claude in Chrome calls and no browser_ call, sent
// there by main's old brief files and the project's own docs (browser-decision-12). It carries the one
// ToolSearch query too, read where the browser is chosen: in the server's instructions alone, six
// sessions on 2.69 and 2.70 still loaded the tools in 14 calls.
export const WORKER_BROWSER_RULE = 'Any web page, to read, scrape, fill in or check a frontend on, is looked at in'
  + ' this project\'s browser, the dashboard server\'s browser_ tools (`node "$DASHBOARD_COMMAND" browser --help`),'
  + ' even when your brief, a file it points to or the project\'s own docs name Claude in Chrome or Playwright:'
  + ` those were written for another session. ${LOAD_BROWSER_TOOLS} ${CHROME_STAYS}`;

const OTHER_BROWSERS: readonly { name: string; pattern: RegExp }[] = [
  { name: 'Claude in Chrome', pattern: /claude[ -]in[ -]chrome/i },
  { name: 'Playwright', pattern: /playwright/i },
];

// What main is told after starting a worker on a brief, or shipping a card, that names another browser:
// '' for one that names none. The worker is told to use this one anyway, so this is a warning, never
// a refusal: a page that needs the person's own Chrome profile is still briefed there.
// `project` is the one the worker works in: with its browser off, only what the setting costs is said.
export function otherBrowserWarning(brief: string, project: string | null): string {
  const named = OTHER_BROWSERS.filter(({ pattern }) => pattern.test(brief)).map(({ name }) => name);
  if (named.length === 0) return '';
  // worker-off.ts turns the Playwright plugin off in workers, so a brief for it needs the setting first.
  const playwright = named.includes('Playwright')
    ? 'A worker has Playwright\'s tools only with workers.extras on in the settings file; the project\'s own'
      + ' Playwright tests run without it.'
    : '';
  if (!isGuideOn('web-pages', project)) return playwright === '' ? '' : `\nwarning: the brief names Playwright. ${playwright}`;
  return `\nwarning: the brief names ${named.join(' and ')}; the worker is told to use this project's browser`
    + ' (the browser_ tools) except where its system prompt says the other stays right; brief Claude in Chrome'
    + ` or Playwright only for those cases.${playwright && ` ${playwright}`}`;
}

// A session command's answer, with the warning when it handed a worker a brief: run's and start's
// prompt, send's text. Every pane door that briefs a worker, the command's and the MCP tools', is
// answered through here (session-requests.ts).
export function briefWarned(command: SessionCommand, reply: SessionReply, project: string | null): SessionReply {
  const brief = 'prompt' in command ? command.prompt : command.kind === 'send' ? command.text : '';
  return reply.ok ? answered(reply.output + otherBrowserWarning(brief, project)) : reply;
}
