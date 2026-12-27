import { isRecord } from '../../shared/app/is-record';
import { proxyLine, readProxy } from '../../shared/browser/proxy';
import { failureText } from '../../shared/errors/failure';
import { isRefused } from '../actions/action';
import { jsonMistake } from '../settings/json-mistake';

// `dashboard browser proxy`: the proxy every project's browser sends its listed hosts through
// (browser-decision-11), shown, set and cleared from a pane or a terminal, with no app needed: it is
// settings.json's browser.proxy, which a running app takes as soon as the file changes. This file holds
// the decisions; browser-program.ts the file and the terminal.

export type ProxyCommand =
  | { kind: 'show' }
  // set's server and hosts, or null for clear.
  | { kind: 'write'; proxy: { server: string; hosts: string[] } | null }
  | { kind: 'refused'; message: string };

// The words after `browser proxy`. The server and hosts as typed: settings.proxy is the one check.
export function parseProxyCommand(words: readonly string[]): ProxyCommand {
  const [change, ...rest] = words;
  if (change === undefined) return { kind: 'show' };
  if (change === 'clear') return rest.length === 0 ? { kind: 'write', proxy: null } : { kind: 'refused', message: 'browser proxy clear takes no words' };
  if (change !== 'set') return { kind: 'refused', message: `no such change: browser proxy ${change}; it is set or clear, or nothing to show the proxy` };
  const [server, ...hosts] = rest;
  if (server === undefined || hosts.length === 0) {
    return { kind: 'refused', message: 'browser proxy set takes a server and one host or more, like socks5://127.0.0.1:1080 *.example.com' };
  }
  return { kind: 'write', proxy: { server, hosts } };
}

// What `browser proxy` prints for the settings file's text, null when there is none. A block that does
// not read says why, since the app reads it as none and sends every site direct.
export function shownProxy(text: string | null, file: string): string {
  let stored: unknown;
  try {
    stored = JSON.parse(text ?? '{}');
  } catch (error: unknown) {
    return `${file} does not read, ${jsonMistake(text ?? '') ?? failureText(error)}: a running app keeps the proxy it had, and no launch starts until it is fixed`;
  }
  const block = isRecord(stored) && isRecord(stored.browser) ? stored.browser.proxy : undefined;
  if (block === undefined || block === null) return `${proxyLine(null)}: no browser.proxy in ${file}`;
  const read = readProxy(block);
  return isRefused(read)
    ? `browser.proxy in ${file} does not read, so every site goes direct: ${read.refused}`
    : `${proxyLine(read)}, set in ${file}`;
}
