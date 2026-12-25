import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';
import { bind, isRefused } from '../actions/action';
import { settingsProxy, type SettingsProxyPorts } from '../actions/settings/proxy';
import { readText } from '../app/missing-file';
import { failureLine } from '../command/failure-line';
import { settingsFilePath, writeSettingsSection } from '../settings/settings-store';
import { failureText } from '../../shared/errors/failure';
import { projectNamedInFile } from '../projects/project-named';
import { cacheHome } from '../app/config-home';
import { LINE_VARIABLE } from '../line/line-words';
import { askThen } from '../workers/session-socket';
import { fileHere, sentFiles } from './files-on-line';
import { addressWord, BROWSER_REQUEST, evalRequest, OUTSIDE_PANE, parseBrowserCommand, wholeFiles, type BrowserRequest } from './browser-cli';
import { parseProxyCommand, shownProxy } from './proxy-cli';

// `browser proxy`: settings.json's browser.proxy, read or written here, in a pane or not; a running app
// takes a change when the file does.
async function runProxyProgram(words: readonly string[]): Promise<number> {
  const settingsFile = settingsFilePath(process.env, homedir());
  const command = parseProxyCommand(words);
  if (command.kind === 'refused') {
    process.stderr.write(`${command.message}\n`);
    return 1;
  }
  try {
    if (command.kind === 'show') {
      process.stdout.write(`${shownProxy(readText(settingsFile), settingsFile)}\n`);
      return 0;
    }
    const ports: SettingsProxyPorts = { writeFile: (proxy) => writeSettingsSection(settingsFile, 'browser', { proxy }) };
    const written = await bind(settingsProxy, ports).call({ proxy: command.proxy });
    if (isRefused(written)) {
      process.stderr.write(`${written.refused}\n`);
      return 1;
    }
    process.stdout.write(`${written.output}, set in ${settingsFile}\n`);
    return 0;
  } catch (error: unknown) {
    process.stderr.write(`${failureLine(error)}\n`);
    return 1;
  }
}

// The whole of the `browser` program outside browser-cli.ts and the app: the words parsed, a project
// name found in ~/.dashboard/projects.yaml, and the command sent for the pane it runs in. `dashboard
// browser` is its one door.
export async function runBrowserProgram(words: readonly string[]): Promise<number> {
  if (words[0] === 'proxy') return runProxyProgram(words.slice(1));
  const parsed = parseBrowserCommand(words);
  if (!parsed.ok) {
    process.stderr.write(`${parsed.message}\n`);
    return 1;
  }
  // An agent in the sandbox has a line instead, and the app knows its pane.
  const isOnLine = process.env[LINE_VARIABLE] !== undefined;
  // Every pane the app opens carries these, and nothing else does.
  const pane = process.env.DASHBOARD_PANE;
  const paneProject = process.env.DASHBOARD_PANE_PROJECT;
  if (!isOnLine && (!pane || !paneProject || process.env.DASHBOARD_SOCKET === undefined)) {
    process.stderr.write(`${OUTSIDE_PANE}\n`);
    return 1;
  }
  let command: BrowserRequest;
  if (parsed.command.verb === 'eval') {
    const { source, out } = parsed.command;
    const read = 'code' in source ? source.code : await readFile(source.file, 'utf8').catch((error: unknown) => ({ failed: failureText(error) }));
    const whole = out === null ? null : wholeFiles([out], homedir(), process.cwd())[0];
    const evaluated = evalRequest({ ...parsed.command, out: whole }, read);
    if (!evaluated.ok) {
      process.stderr.write(`${evaluated.message}\n`);
      return 1;
    }
    command = evaluated.request;
  } else if (parsed.command.verb === 'upload') {
    command = { ...parsed.command, files: wholeFiles(parsed.command.files, homedir(), process.cwd()) };
  } else if (parsed.command.verb === 'open' || parsed.command.verb === 'go') {
    command = { ...parsed.command, url: addressWord(parsed.command.url, process.cwd(), existsSync) };
  } else command = parsed.command;
  if ('project' in command && command.project !== null) {
    const named = projectNamedInFile(command.project);
    if (!named.ok) {
      process.stderr.write(`${named.message}\n`);
      return 1;
    }
    command = { ...command, project: named.path };
  }
  const sent = isOnLine && command.verb === 'upload' ? sentFiles(command.files) : undefined;
  if (sent !== undefined && 'refused' in sent) {
    process.stderr.write(`${sent.refused}\n`);
    return 1;
  }
  const out = command.verb === 'eval' ? command.out : null;
  return askThen([BROWSER_REQUEST, pane ?? '', JSON.stringify(sent === undefined ? command : { ...command, ...sent }), paneProject ?? ''], (reply) => fileHere(reply, out, path.join(cacheHome(process.env, homedir()), 'dashboard-browser')));
}
