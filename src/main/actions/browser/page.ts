import path from 'node:path';
import type { Refused } from '../../../shared/app/bridge';
import { stringOrEmpty } from '../../../shared/app/is-record';
import type { ViewportSize } from '../../../shared/browser/browser';
import { isRefused, action } from '../action';
import { isFilledText, trimmedTextOrNull } from '../input';
import { KEY_NAMES, keyEventOf, type KeyEvent } from '../../browser/page-keys';
import { wholeNumber } from '../../browser/browser-tabs';
import type { BrowserPorts, PageAct, PageNode, ScriptOptions } from './browser-ports';
import { agentInput, targetTab, type AgentTarget } from './target';
import { DASHBOARD_FOLDER_NAME } from '../../app/dashboard-folder';
import { failureText } from '../../../shared/errors/failure';

// browser.resize, browser.click, browser.type, browser.press, browser.upload and browser.eval: what an agent does to a page it
// holds, through the browser command. An element is named by a ref from a snapshot or a change
// summary (browser-page.ts), the accessibility tree trimmed to what can be clicked or typed in.
// Click, type and press answer what changed on the page under their own line (page-changes.ts).

// Wide and tall enough for a phone held either way and a desktop, and no wider than a screen goes.
const LARGEST_SIDE = 4000;
const SMALLEST_SIDE = 100;

function sizeOf(raw: Record<string, unknown>): ViewportSize | null | Refused {
  if (raw.width === undefined && raw.height === undefined) return null;
  const width = wholeNumber(raw.width);
  const height = wholeNumber(raw.height);
  const fits = (side: number | null) => side !== null && side >= SMALLEST_SIDE && side <= LARGEST_SIDE;
  if (!fits(width) || !fits(height)) return { refused: `a size is two whole numbers from ${SMALLEST_SIDE} to ${LARGEST_SIDE}, like 390x844` };
  return { width: width as number, height: height as number };
}

// A size lays the page out as a window that size would; none puts it back as the view is.
export const browserResize = action<BrowserPorts, AgentTarget & { size: ViewportSize | null }, { output: string }>('browser.resize', {
  words: ['tab'],
  input(raw) {
    const target = agentInput(raw);
    if (isRefused(target)) return target;
    const size = sizeOf(raw);
    return isRefused(size) ? size : { ...target, size };
  },
  async run(ports, { pane, tab, size }) {
    const found = targetTab(ports, { pane, tab });
    if (isRefused(found)) return found;
    await ports.emulate(tab, size);
    return { output: size === null ? `tab ${tab} is as its view is` : `tab ${tab} laid out at ${size.width}x${size.height}` };
  },
});

// The element a ref names in the tab's last snapshot, once the pane holds the tab.
function heldNode(ports: BrowserPorts, { pane, tab }: AgentTarget, ref: string): PageNode | Refused {
  const found = targetTab(ports, { pane, tab });
  if (isRefused(found)) return found;
  return ports.refsOf(tab).get(ref) ?? { refused: `tab ${tab}'s last snapshot has no ${ref}; take one with \`browser snapshot ${tab}\`` };
}

// The pane, the tab and the element ref an act names, or why not.
function refTarget(raw: Record<string, unknown>): AgentTarget & { ref: string } | Refused {
  const target = agentInput(raw);
  if (isRefused(target)) return target;
  const ref = stringOrEmpty(raw.ref).trim();
  return ref === '' ? { refused: 'no element was named: a ref from `browser snapshot`, like e3' } : { ...target, ref };
}

// The pane, the tab and the element ref an act may name, null when it names none and acts where the
// page's own focus is.
function maybeRefTarget(raw: Record<string, unknown>): AgentTarget & { ref: string | null } | Refused {
  if (raw.ref !== undefined && raw.ref !== null) return refTarget(raw);
  const target = agentInput(raw);
  return isRefused(target) ? target : { ...target, ref: null };
}

// The element the ref names, or null for the page when there is none, once the pane holds the tab.
function heldNodeOrPage(ports: BrowserPorts, input: AgentTarget & { ref: string | null }): PageNode | null | Refused {
  if (input.ref !== null) return heldNode(ports, input, input.ref);
  const found = targetTab(ports, input);
  return isRefused(found) ? found : null;
}

// The act done, said, and what it changed on the page under it. A look that fails once the act is
// done (the click navigated or closed the tab) leaves the act done: an agent told it failed acts again.
async function actAndSay(ports: BrowserPorts, tab: number, act: Exclude<PageAct, { kind: 'upload' }>, said: string): Promise<string> {
  await ports.act(tab, act);
  const changes = await ports.changesAfter(tab, act.node)
    .catch((error: unknown) => `what changed could not be read (${failureText(error)}); \`browser snapshot\` for the page`);
  return `${said}\n${changes}`;
}

export const browserClick = action<BrowserPorts, AgentTarget & { ref: string }, { output: string }>('browser.click', {
  words: ['tab', 'ref'],
  input: refTarget,
  async run(ports, input) {
    const node = heldNode(ports, input, input.ref);
    if (isRefused(node)) return node;
    return { output: await actAndSay(ports, input.tab, { kind: 'click', node }, `clicked ${input.ref} in tab ${input.tab}`) };
  },
});

// Text at the end of what the named field holds, or with no ref at the page's own caret: an editor
// such as CodeMirror, whose content no snapshot names, once a click has put the caret in it.
export const browserType = action<BrowserPorts, AgentTarget & { ref: string | null; text: string }, { output: string }>('browser.type', {
  words: ['tab', 'ref', 'text'],
  input(raw) {
    const target = maybeRefTarget(raw);
    if (isRefused(target)) return target;
    return isFilledText(raw.text) ? { ...target, text: raw.text } : { refused: 'no text was given to type' };
  },
  async run(ports, input) {
    const node = heldNodeOrPage(ports, input);
    if (isRefused(node)) return node;
    const into = input.ref ?? await ports.focusedField(input.tab);
    if (into === null) return { refused: `nothing that takes text has focus in tab ${input.tab}; click into it first` };
    return { output: await actAndSay(ports, input.tab, { kind: 'type', node, text: input.text }, `typed into ${into} in tab ${input.tab}`) };
  },
});

// A key to the page, to the element named first when a ref is given.
export const browserPress = action<BrowserPorts, AgentTarget & { key: KeyEvent; ref: string | null }, { output: string }>('browser.press', {
  words: ['tab', 'key'],
  input(raw) {
    const key = keyEventOf(stringOrEmpty(raw.key));
    if (key === null) return { refused: `a key is one character or one of ${KEY_NAMES}` };
    const target = maybeRefTarget(raw);
    return isRefused(target) ? target : { ...target, key };
  },
  async run(ports, input) {
    const node = heldNodeOrPage(ports, input);
    if (isRefused(node)) return node;
    const act: PageAct = { kind: 'press', key: input.key, node };
    return { output: await actAndSay(ports, input.tab, act, `pressed ${input.key.key === ' ' ? 'Space' : input.key.key} in tab ${input.tab}`) };
  },
});

// Files set on an <input type=file>, as a person's pick in the file dialog would: a form's CV. A ref
// that is no file input is clicked, and the file chooser that opens is caught and answered: a button
// whose page makes its input only on the click. One that submits its form is refused, not clicked.
// A path is made whole by the command, against the folder it runs in (browser-program.ts).
export const browserUpload = action<BrowserPorts, AgentTarget & { ref: string; files: string[] }, { output: string }>('browser.upload', {
  words: ['tab', 'ref', 'files'],
  input(raw) {
    const target = refTarget(raw);
    if (isRefused(target)) return target;
    const files = Array.isArray(raw.files) ? raw.files.map(stringOrEmpty) : [];
    if (files.length === 0 || files.includes('')) return { refused: 'no file was named to upload' };
    const partial = files.find((file) => !path.isAbsolute(file));
    return partial === undefined ? { ...target, files } : { refused: `${partial} is not a whole path` };
  },
  async run(ports, input) {
    const node = heldNode(ports, input, input.ref);
    if (isRefused(node)) return node;
    for (const file of input.files) {
      if (!await ports.isFile(file)) return { refused: `there is no file at ${file}` };
    }
    const direct = await ports.fileInputOf(input.tab, node);
    if (direct === null && await ports.submitsForm(input.tab, node)) {
      return { refused: `${input.ref} submits its form; upload into the upload button or the file input` };
    }
    const fileInput = direct === null ? await ports.chooserOf(input.tab, node) : { node, ...direct };
    if (fileInput === null) return { refused: `${input.ref} is no file input, and clicking it opened no file chooser` };
    if (input.files.length > 1 && !fileInput.multiple) return { refused: `${input.ref} takes one file, and ${input.files.length} were named` };
    await ports.act(input.tab, { kind: 'upload', node: fileInput.node, files: input.files });
    const count = input.files.length === 1 ? path.basename(input.files[0]) : `${input.files.length} files`;
    return { output: `put ${count} in ${input.ref} in tab ${input.tab}` };
  },
});

// A script the agent wrote, run in the page it holds: anything a page's own code may do, which is
// why it is an action and not a read.
// The longest `--timeout`: each wait and the script take at most this, and a tool call holds its
// session for as long.
export const LONGEST_WAIT_SECONDS = 120;
// An app's own state, such as the board's cards, which the app writes past every hook guarding them.
const isInAppState = (file: string): boolean => file.split(/[\\/]/).includes(DASHBOARD_FOLDER_NAME);
export const browserEval = action<BrowserPorts, AgentTarget & { script: string } & ScriptOptions, { output: string }>('browser.eval', {
  words: ['tab', 'script'],
  input(raw) {
    const target = agentInput(raw);
    if (isRefused(target)) return target;
    if (typeof raw.script !== 'string' || raw.script.trim() === '') return { refused: 'the script is empty' };
    const timed = raw.timeout !== undefined && raw.timeout !== null;
    const timeout = timed ? wholeNumber(raw.timeout) : null;
    if (timed && (timeout === null || timeout < 1 || timeout > LONGEST_WAIT_SECONDS)) {
      return { refused: `--timeout takes a whole number of seconds from 1 to ${LONGEST_WAIT_SECONDS}` };
    }
    const out = trimmedTextOrNull(raw.out);
    if (out !== null && !path.isAbsolute(out)) return { refused: `${out} is not a whole path` };
    if (out !== null && isInAppState(out)) return { refused: `${out} is in a ${DASHBOARD_FOLDER_NAME} folder, which only the app and its commands write` };
    return { ...target, script: raw.script, waitFor: trimmedTextOrNull(raw.waitFor), until: trimmedTextOrNull(raw.until), timeout, out, frame: trimmedTextOrNull(raw.frame) };
  },
  async run(ports, { pane, tab, script, ...options }) {
    const found = targetTab(ports, { pane, tab });
    if (isRefused(found)) return found;
    const said = await ports.runScript(tab, script, options);
    return isRefused(said) ? said : { output: said };
  },
});
