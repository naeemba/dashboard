import path from 'node:path';
import { readFlagMap } from '../command/flags';
import { wholePath } from '../app/whole-path';
import { wholeNumber } from './browser-tabs';
import { findPattern } from './page-find';
import { DEFAULT_READ_TOKENS } from './page-reader';
import type { ScriptOptions } from '../actions/browser/browser-ports';
import type { ReadOptions } from './browser-page';

// The `dashboard browser` command's words: what each verb takes, read by the command so a typo is
// answered without the app, and sent to the app as one parsed command (browser-requests.ts). Every
// verb acts for the agent in the pane the command runs in (DASHBOARD_PANE); outside a pane there is
// none, and the command refuses.

// The first word of a browser request on the session socket, then the pane, then the command as JSON.
export const BROWSER_REQUEST = 'browser-request';

type OnTab = { tab: number };
const ON_TAB_ONLY = ['claim', 'release', 'close', 'back', 'forward', 'reload', 'reset', 'console', 'network'] as const;
const isOnTabOnly = (verb: string): verb is typeof ON_TAB_ONLY[number] => (ON_TAB_ONLY as readonly string[]).includes(verb);
export type BrowserCommand =
  | { verb: 'open'; url: string; project: string | null; read: ReadOptions | null }
  | { verb: 'tabs'; project: string | null }
  | ({ verb: typeof ON_TAB_ONLY[number] } & OnTab)
  | ({ verb: 'go'; url: string; read: ReadOptions | null } & OnTab)
  | ({ verb: 'resize'; width: number; height: number } & OnTab)
  | ({ verb: 'read' } & ReadOptions & OnTab)
  | ({ verb: 'screenshot'; full: boolean; element: string | null } & OnTab)
  | ({ verb: 'snapshot'; selector: string | null; near: string | null } & OnTab)
  | ({ verb: 'click'; ref: string } & OnTab)
  | ({ verb: 'type'; ref: string | null; text: string } & OnTab)
  | ({ verb: 'press'; key: string; ref: string | null } & OnTab)
  | ({ verb: 'upload'; ref: string; files: string[] } & OnTab)
  | ({ verb: 'eval'; source: { file: string } | { code: string } } & ScriptOptions & OnTab);

// What the command sends the app: eval's file read here, where its path means what the agent meant,
// and so is its --out made whole.
export type BrowserRequest =
  | Exclude<BrowserCommand, { verb: 'eval' }>
  | ({ verb: 'eval'; script: string } & ScriptOptions & OnTab);

// eval's request once its file is read: the script it holds, or the read's failure as the refusal.
export const evalRequest = (
  { tab, waitFor, until, timeout, out, frame }: Extract<BrowserCommand, { verb: 'eval' }>,
  read: string | { failed: string },
): { ok: true; request: Extract<BrowserRequest, { verb: 'eval' }> } | { ok: false; message: string } =>
  typeof read === 'string'
    ? { ok: true, request: { verb: 'eval', tab, waitFor, until, timeout, out, frame, script: read } }
    : { ok: false, message: `the script file could not be read: ${read.failed}` };

// Each file to upload as the agent meant it: from `~`, whole, or from the folder the command runs in.
export const wholeFiles = (files: readonly string[], home: string, folder: string): string[] =>
  files.map((file) => wholePath(file, home) ?? path.resolve(folder, file));

// The address open and go send: a path from the folder the command runs in made whole, as only here
// is that folder known: one from ./ or ../, or a bare name a file or folder there has, so
// `gallery.html` beside the page is that page and not https://gallery.html. Anything else as given,
// a whole path or ~ read by the app.
export const addressWord = (word: string, folder: string, exists: (file: string) => boolean): string => {
  if (word.trim() === '') return word;
  const whole = path.resolve(folder, word);
  if (/^\.\.?([/\\]|$)/.test(word)) return whole;
  return !/^[a-z][a-z0-9+.-]*:/i.test(word) && wholePath(word, folder) === undefined && exists(whole) ? whole : word;
};

export const BROWSER_USAGE = `browser — the project's browser tabs, for the agent in this pane

  browser open <url> [--project <name|aka>] [--read] [--max-tokens <n>] [--selector <css>] [--scroll]
        [--find "<text>|/regex/"]
                                              open a tab you hold; prints its id once its page
                                              loads, or that it failed to load and why; --read,
                                              or any of read's flags, prints the page under it.
                                              <url> may be a file: an .html with the files beside
                                              it, an image, a PDF, or a folder of images as a
                                              gallery, as /path, ~/path, ./path or file:///path
  browser tabs [--project <name|aka>]         every tab: id, who holds it, address, title
  browser claim <tab>                         hold a tab the user opened
  browser release <tab>                       hand a tab back to the user
  browser close <tab>                         close a tab you are done with
  browser go <tab> <url> [--read] [--max-tokens <n>] [--selector <css>] [--scroll] [--find "<text>|/regex/"]
                                              as open does, in a tab you hold
  browser back|forward|reload <tab>
  browser resize <tab> <width>x<height>       lay the page out at that size, as a phone: 390x844
  browser reset <tab>                         lay it out at the view's own size again
  browser read <tab> [--max-tokens <n>] [--selector <css>] [--scroll] [--find "<text>|/regex/"]
                                              the page's main content as markdown, read here;
                                              --scroll first loads what appears on scrolling;
                                              --find prints only the blocks that match, each
                                              under its heading with a block either side
  browser screenshot <tab> [--full] [--element <css>]
                                              a PNG of the page; prints its path
  browser snapshot <tab> [--selector <css>] [--near <ref>]
                                              what can be clicked or typed in, each with a ref (e3);
                                              --selector only inside that element, --near only the
                                              section the ref is in
  browser click <tab> <ref>                   click, type and press print what changed on the page
  browser type <tab> [<ref>] "<text>"         types at the end of what the field holds, or with
                                              no ref at the caret of the focused element (an editor)
                                              --text "<text>" for text that looks like a ref (e4)
  browser press <tab> <key> [<ref>]           Enter, Tab, Escape, an arrow, or one character
  browser upload <tab> <ref> <file>...        set a file input's files, or answer the chooser a button opens
  browser eval <tab> <script file> | --code "<js>"
        [--wait-for <css>] [--until "<js>"] [--timeout <seconds>] [--out <file>] [--frame <f1>]
                                              run the file's or --code's JavaScript in the page,
                                              once --wait-for matches and then --until is true (each
                                              waited on 10 seconds or --timeout, past which the
                                              refusal says what the tab shows, the script 15 or a
                                              longer --timeout), in a block of its own; prints its last
                                              expression's value, a promise awaited, or saves a long
                                              one and prints its path and head; --out writes it there;
                                              --frame runs it in a frame the last snapshot named
  browser console <tab>                       the last errors the page logged
  browser network <tab>                       the last requests that failed
  browser proxy [set <server> <host>... | clear]
                                              the proxy every project's browser sends the hosts
                                              it lists through, every other site direct; set
                                              replaces it, socks5://127.0.0.1:1080 *.example.com,
                                              a host read as *.x is x and every host under it;
                                              clear sends every site direct. Kept in settings.json
                                              and used at once, no restart; needs no pane or app

You act only on the tabs you hold: the ones you opened and the ones you claimed. A tab opens behind
the one the user is on. The user can take any tab back; your next call on it then says so, and it is
theirs. Close each tab you are done with before you finish: your tabs go back to the user when your
pane is released or your agent exits, and they stay open. A main's tab unused for a while gets one
question from the app; close it, or leave it and it stays. A worker is never asked. --project opens
a tab in another open project's browser. A ref stays the tab's name for its element until the page
drops it: one from what click, type or press print works as a snapshot's does. A tab is its id, or a
line naming it as open prints it: "opened tab 8" is tab 8. read prints its
token estimate first, and cuts at --max-tokens (${DEFAULT_READ_TOKENS} by default).`;

type Parsed = { ok: true; command: BrowserCommand } | { ok: false; message: string };

const refuse = (message: string): Parsed => ({ ok: false, message });

// The flags each verb knows: values, then switches.
const READ_FLAGS: [string[], string[]] = [['max-tokens', 'selector', 'find'], ['scroll']];
const FLAGS: Record<string, [string[], string[]]> = {
  open: [['project', ...READ_FLAGS[0]], [...READ_FLAGS[1], 'read']],
  go: [READ_FLAGS[0], [...READ_FLAGS[1], 'read']],
  tabs: [['project'], []],
  read: READ_FLAGS,
  screenshot: [['element'], ['full']],
  snapshot: [['selector', 'near'], []],
  eval: [['wait-for', 'until', 'timeout', 'code', 'out', 'frame'], []],
  type: [['text'], []],
};

// The words that are no flag, then the flags anywhere among them as readFlagWords reads them
// (--name value or --name=value), keyed by name.
function flagsOf(verb: string, words: readonly string[]): { flags: Map<string, string>; rest: string[] } | string {
  const [allowed, switches] = FLAGS[verb] ?? [[], []];
  const read = readFlagMap(words, allowed, switches);
  return 'message' in read ? read.message : { flags: read.flags, rest: read.positional };
}

// read's flags, or why they were refused.
function readOptions(flags: Map<string, string>): ReadOptions | { refused: string } {
  const typed = flags.get('max-tokens');
  const maxTokens = typed === undefined ? null : wholeNumber(typed);
  if (typed !== undefined && (maxTokens === null || maxTokens < 1)) return { refused: '--max-tokens takes a whole number above 0' };
  const find = flags.get('find') ?? null;
  const pattern = find === null ? null : findPattern(find);
  if (pattern !== null && 'refused' in pattern) return pattern;
  return { maxTokens, selector: flags.get('selector') ?? null, scroll: flags.has('scroll'), find };
}

// open's and go's read, asked for with --read or any of read's own flags; null when none is given.
function readAsked(flags: Map<string, string>): { read: ReadOptions | null } | Parsed {
  if (!flags.has('read') && !READ_FLAGS.flat().some((name) => flags.has(name))) return { read: null };
  const read = readOptions(flags);
  return 'refused' in read ? refuse(read.refused) : { read };
}

// The tab a word names: its id, or a line naming it as open prints it ("opened tab 8", "tab 8"), so
// the line kept from an open is taken where a tab is.
export function tabOf(word: string | undefined): number | null {
  const named = /^\s*(?:opened\s+)?tab\s+(\d+)\s*$/i.exec(word ?? '');
  return named === null ? wholeNumber(word) : Number(named[1]);
}

function parseOnTab(verb: string, rest: readonly string[], flags: Map<string, string>): Parsed {
  const tab = tabOf(rest[0]);
  if (tab === null) {
    const given = rest[0] === undefined ? 'none was given' : `${JSON.stringify(rest[0])} is none`;
    return refuse(`browser ${verb} needs a tab id, the one \`browser open\` or \`browser tabs\` prints; ${given}`);
  }
  const words = rest.slice(1);
  const takes = (count: number, what: string): Parsed | null => (words.length === count ? null : refuse(`browser ${verb} takes ${what}`));
  if (isOnTabOnly(verb)) return takes(0, 'only a tab id') ?? { ok: true, command: { verb, tab } };
  switch (verb) {
    case 'go': {
      const asked = readAsked(flags);
      if (!('read' in asked)) return asked;
      return takes(1, 'a tab id and an address') ?? { ok: true, command: { verb, tab, url: words[0], read: asked.read } };
    }
    case 'resize': {
      const size = /^(\d+)x(\d+)$/.exec(words[0] ?? '');
      if (words.length !== 1 || size === null) return refuse('browser resize takes a tab id and a size, like 390x844');
      return { ok: true, command: { verb, tab, width: Number(size[1]), height: Number(size[2]) } };
    }
    case 'read': {
      const read = readOptions(flags);
      if ('refused' in read) return refuse(read.refused);
      return takes(0, 'only a tab id and its flags') ?? { ok: true, command: { verb, tab, ...read } };
    }
    case 'screenshot': {
      const element = flags.get('element') ?? null;
      if (element !== null && flags.has('full')) return refuse('a screenshot is of the full page or of one element, not both');
      return takes(0, 'only a tab id and its flags') ?? { ok: true, command: { verb, tab, full: flags.has('full'), element } };
    }
    case 'snapshot': {
      const [selector, near] = ['selector', 'near'].map((name) => flags.get(name) ?? null);
      if (selector !== null && near !== null) return refuse('a snapshot is of the page, inside a selector or near a ref, one of them');
      return takes(0, 'only a tab id and its flags') ?? { ok: true, command: { verb, tab, selector, near } };
    }
    case 'click': return takes(1, 'a tab id and a ref from `browser snapshot`') ?? { ok: true, command: { verb, tab, ref: words[0] } };
    case 'type': {
      // --text is never read as a ref: the MCP tool's text, and a word shaped like one (e4) to type.
      const given = flags.get('text');
      const all = given === undefined ? words : [...words, given];
      if (all.length !== 1 && all.length !== 2) return refuse('browser type takes a tab id, maybe a ref, and the text');
      // A lone ref is text forgotten, not text to type: typed, the ref would go into the page.
      if (given === undefined && words.length === 1 && /^e\d+$/.test(words[0])) {
        return refuse(`text missing: browser type <tab> <ref> "<text>"; to type ${words[0]} itself, --text ${words[0]}`);
      }
      const [ref, text] = all.length === 2 ? all : [null, all[0]];
      return { ok: true, command: { verb, tab, ref, text } };
    }
    case 'press': {
      if (words.length !== 1 && words.length !== 2) return refuse('browser press takes a tab id, a key and maybe a ref');
      return { ok: true, command: { verb, tab, key: words[0], ref: words[1] ?? null } };
    }
    case 'upload': {
      if (words.length < 2) return refuse('browser upload takes a tab id, a ref and one file or more');
      return { ok: true, command: { verb, tab, ref: words[0], files: words.slice(1) } };
    }
    case 'eval': {
      const code = flags.get('code');
      if (words.length !== (code === undefined ? 1 : 0)) return refuse('browser eval takes a tab id and a script file, or a tab id and --code');
      const typed = flags.get('timeout');
      const timeout = typed === undefined ? null : wholeNumber(typed);
      if (typed !== undefined && timeout === null) return refuse('--timeout takes a whole number of seconds');
      const source = code === undefined ? { file: words[0] } : { code };
      const [waitFor, until, out, frame] = ['wait-for', 'until', 'out', 'frame'].map((name) => flags.get(name) ?? null);
      return { ok: true, command: { verb, tab, source, waitFor, until, timeout, out, frame } };
    }
    default: return refuse(`no such verb: browser ${verb}\n\n${BROWSER_USAGE}`);
  }
}

export function parseBrowserCommand(words: readonly string[]): Parsed {
  const [verb, ...given] = words;
  if (verb === undefined) return refuse(BROWSER_USAGE);
  const parsed = flagsOf(verb, given);
  if (typeof parsed === 'string') return refuse(parsed);
  const { flags, rest } = parsed;
  const project = flags.get('project') ?? null;
  if (verb === 'open') {
    if (rest.length !== 1) return refuse('browser open takes one address');
    const asked = readAsked(flags);
    if (!('read' in asked)) return asked;
    return { ok: true, command: { verb, url: rest[0], project, read: asked.read } };
  }
  if (verb === 'tabs') return rest.length === 0 ? { ok: true, command: { verb, project } } : refuse('browser tabs takes no words');
  return parseOnTab(verb, rest, flags);
}

// The command's one refusal outside a pane: a tab is held by a pane, and a terminal of its own is none.
export const OUTSIDE_PANE = 'browser runs only in a Dashboard pane: a tab is held by the agent in a pane, and this terminal is none';
