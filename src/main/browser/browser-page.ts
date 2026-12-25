import { mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import type { Refused } from '../../shared/app/bridge';
import { isRecord } from '../../shared/app/is-record';
import { failureText } from '../../shared/errors/failure';
import { NO_TABS, type BrowserState, type ViewportSize } from '../../shared/browser/browser';
import type { PageAct, PageNode, ScriptOptions } from '../actions/browser/browser-ports';
import { isRefused } from '../actions/action';
import { LONGEST_WAIT_SECONDS } from '../actions/browser/page';
import { heldTab, tabFound, tabLines } from './browser-holds';
import { PageTimeout, PROTOCOL_SECONDS, type PagePorts } from './view-ports';
import { findInPage, findPattern, foundText } from './page-find';
import { DEFAULT_READ_TOKENS, READ_SCRIPT, readingText, readPage, shortForPage, type ReaderPage } from './page-reader';
import { framesOf, PAGE_ITSELF, scriptPlaceOf, type PageFrame, type ScriptPlace } from './page-frames';
import { unreadableShotNote } from './shot-size';
import { newRefs, repointRefs, snapshotText, viewOf, type AXNode, type FileInputNode, type Listed, type PageView, type Refs, type SnapshotFrame } from './page-snapshot';
import { changesBetween } from './page-changes';
import { scriptBlock, unfinishedNote } from './script-block';
import { DREW_FRAME_SCRIPT, drewFrame, withDrawingNote } from './page-drawing';
import { failedText, showingText } from './page-loaded';

// The one module that drives a page's content, over the DevTools protocol browser-views.ts attaches
// to a tab: the reads the browser command answers (read, screenshot, snapshot, console, network,
// tabs), and what the page actions do (browser.resize, click, type, press, eval), in the frame of the
// page the snapshot found the element in (page-frames.ts). A read asks for no
// change, so it is no action (what `read --scroll` makes a page load is the page's own doing,
// browser-decision-2), but it is held to the same claim: a pane reads only a tab it holds. Its own
// few decisions (what a page's exception reads as, how a picture is cut, how long a saved file is
// kept, a script past the protocol's wait stopped, a stale ref's protocol error said
// as "take a new snapshot", a reset laying the page out at the view's own size before it clears)
// are tested through fake PagePorts in browser-page.test.ts; the rest is page-reader.ts's,
// page-snapshot.ts's, page-log.ts's and browser-holds.ts's.

// The tallest page a full screenshot takes: past it, the picture is a strip nobody reads.
const TALLEST_SHOT = 16_000;
// A page that lays itself out wider than any screen is cut there, so a picture is never gigabytes.
const WIDEST_SHOT = 4000;

// How long a file is kept: each one saved clears the folder of those older.
const FILE_KEPT_MS = 24 * 60 * 60 * 1000;
// What the protocol says of a node the page dropped or hid since the snapshot, said as the ref being
// stale. Any other failure, a closed tab or a hung page, is said as itself.
const STALE_NODE = /not focusable|box model|layout object|no node|detached|could not find node|session with given id/i;
// Where a typed text goes in the field: at the end of what it holds. Focus alone leaves the caret
// where the field last had it, the start of one filled from its HTML that nobody has clicked.
const CARET_TO_END = `function () {
  if (this.isContentEditable) { const range = document.createRange(); range.selectNodeContents(this); range.collapse(false); getSelection().removeAllRanges(); getSelection().addRange(range); return; }
  try { const end = String(this.value ?? '').length; this.setSelectionRange?.(end, end); } catch {}
}`;
// What has focus, through shadow roots and same-origin frames, when it takes text: its tag and name.
// A frame from another origin is taken on trust, as its own focus cannot be read from here. A
// read-only field, or an input that holds no text (a checkbox, a submit button), does not take it.
const FOCUSED_FIELD = `(() => {
  const NOT_TEXT = ['checkbox', 'radio', 'button', 'submit', 'reset', 'file', 'image', 'range', 'color', 'hidden'];
  let element = document.activeElement;
  while (element?.shadowRoot?.activeElement || element?.contentDocument?.activeElement) {
    element = element.shadowRoot?.activeElement ?? element.contentDocument.activeElement;
  }
  const tag = element?.localName;
  const takesText = element?.isContentEditable || ['iframe', 'frame'].includes(tag)
    || (['input', 'textarea'].includes(tag) && !element.readOnly && !NOT_TEXT.includes(element.type));
  if (!takesText) return null;
  const name = element.getAttribute('aria-label') || element.getAttribute('name') || element.getAttribute('placeholder') || element.id;
  return name ? tag + ' "' + name + '"' : tag;
})()`;
// A button's type is submit when it names none, which submits only inside a form; one that says so
// is refused anywhere, as a page's own script may submit on it.
const SUBMITS_FORM = `function () {
  return (this.type === 'submit' || this.type === 'image') && (this.form != null || this.hasAttribute('type'));
}`;
// How long `browser upload` on a button waits for the file chooser its click opens.
const CHOOSER_WAIT_MS = 5000;
// The longest answer `browser eval` prints itself, about 2500 tokens, far under what a tool's answer
// holds; past it the answer goes to a file, whose path is printed with the answer's first
// ANSWER_HEAD_CHARACTERS, so a list's first rows cost no second call.
export const INLINE_ANSWER_CHARACTERS = 10_000;
export const ANSWER_HEAD_CHARACTERS = 2000;
// How long each of `browser eval`'s waits takes when --timeout names none, and the longest one look
// in the page waits: under the protocol's own 15 seconds, so a longer wait is several looks.
const WAIT_SECONDS = 10;
const LOOK_MS = 10_000;
// Looks every tenth of a second until `check` answers something true or `ms` pass; a check that
// throws, such as a selector the page does not take, throws.
const WAIT_SCRIPT = `(check, ms) => new Promise((done, fail) => {
  const end = Date.now() + ms;
  const look = async () => {
    try { if (await check()) return done(true); } catch (error) { return fail(error); }
    if (Date.now() > end) done(false); else setTimeout(look, 100);
  };
  look();
})`;
// What a script answers that is no plain value, awaited when it is a promise or a thenable, then
// read by value. replMode awaits only its own wrapper, so `(async () => ...)()` answered {}.
const SETTLED = 'async function () { return await this; }';
const SCRIPT_GROUP = 'browser-eval';

// What `browser read --scroll` does first: scrolls the page down a screen at a time, so content a
// page loads only once it is scrolled to (a LinkedIn profile's sections) is there to read, then back
// where it was. It stops at the bottom once the page stops growing, or after LAZY_STEPS screens.
// ponytail: scrolls the document only; a page scrolling an inner panel stays unloaded below it.
const LAZY_STEPS = 20;
const SCROLL_SCRIPT = `async (steps) => {
  const page = document.scrollingElement ?? document.documentElement;
  const start = page.scrollTop;
  for (let step = 0; step < steps && page.scrollHeight > innerHeight; step++) {
    const height = page.scrollHeight;
    page.scrollTop += innerHeight;
    await new Promise((done) => setTimeout(done, 200));
    if (page.scrollTop + innerHeight >= page.scrollHeight - 1 && page.scrollHeight === height) break;
  }
  page.scrollTop = start;
}`;

export type ReadOptions = { maxTokens: number | null; selector: string | null; scroll: boolean; find: string | null };
type ShotOptions = { full: boolean; element: string | null };
// A snapshot of a region: what is inside the element a CSS selector matches, or under the section a ref is in.
type SnapshotOptions = { selector: string | null; near: string | null };

// How long after a click, type or press the page is given to answer it before what changed is read:
// a page's own script that shows a dialog or a field's error runs after the event, not in it.
// ponytail: a fixed wait, too short for a slow request's answer; wait for the DOM to go quiet if it shows.
const SETTLE_MS = 300;

const notASelector = (selector: string, reason: string): string => `${selector} is not a selector the page takes: ${reason}`;
const noMatch = (id: number, selector: string): Refused => ({ refused: `nothing in tab ${id} matches ${selector}` });

// What Runtime.evaluate answers: the value, or the exception the expression threw. NaN, Infinity,
// -0 and a BigInt, which JSON cannot carry, come as unserializableValue, a string. A null comes as
// a value of null; only undefined leaves value out.
function evaluated(answer: unknown): { value: unknown } | { thrown: string } {
  if (!isRecord(answer)) return { thrown: 'the page answered nothing' };
  if (isRecord(answer.exceptionDetails)) {
    const exception = isRecord(answer.exceptionDetails.exception) ? answer.exceptionDetails.exception.description : undefined;
    return { thrown: typeof exception === 'string' ? exception.split('\n')[0] : String(answer.exceptionDetails.text) };
  }
  if (!isRecord(answer.result)) return { value: undefined };
  return { value: 'value' in answer.result ? answer.result.value : answer.result.unserializableValue };
}

// Everything in the folder saved longer ago than FILE_KEPT_MS, removed.
async function dropOldFiles(folder: string, now: number): Promise<void> {
  for (const name of await readdir(folder).catch(() => [])) {
    const file = path.join(folder, name);
    const taken = await stat(file).then((found) => found.mtimeMs, () => now);
    if (now - taken > FILE_KEPT_MS) await rm(file, { recursive: true, force: true });
  }
}

// What DOM.describeNode says of a node, read as a file input or not. Its attributes are a flat list,
// name then value; `multiple` is there or not, whatever its value.
function attributesOf(attributes: unknown): Map<string, string> {
  const named = new Map<string, string>();
  if (!Array.isArray(attributes)) return named;
  for (let index = 0; index < attributes.length; index += 2) named.set(String(attributes[index]).toLowerCase(), String(attributes[index + 1]));
  return named;
}

function fileInput(nodeName: unknown, attributes: unknown): { multiple: boolean } | null {
  if (nodeName !== 'INPUT') return null;
  const named = attributesOf(attributes);
  return named.get('type')?.toLowerCase() === 'file' ? { multiple: named.has('multiple') } : null;
}

export function browserPage(pages: PagePorts, allBrowsers: () => ReadonlyMap<string, BrowserState>, folder: string, now: () => number = Date.now) {
  // Each tab's refs, one numbering for every snapshot and change summary (page-snapshot.ts), the page
  // as it last answered either, which the next act's summary is told against, and the frames its
  // last snapshot named.
  // ponytail: a closed tab's refs, view and frame names stay, and a tab's refs grow with each node it lists; drop them on close if it shows.
  const refs = new Map<number, Refs>();
  const views = new Map<number, PageView>();
  const frames = new Map<number, Map<string, PageFrame>>();
  // Each tab's frame names, by frame id, kept across looks as refs are (page-frames.ts).
  const frameNames = new Map<number, Map<string, string>>();
  const refsOf = (id: number): Refs => {
    const found = refs.get(id) ?? newRefs();
    refs.set(id, found);
    return found;
  };

  async function evaluate(id: number, expression: string, { session, contextId }: ScriptPlace = PAGE_ITSELF): Promise<{ value: unknown } | { thrown: string }> {
    return evaluated(await pages.send(id, 'Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, contextId }, session));
  }

  // The tabs an agent laid out at a size of its own, so a release clears only those and a tab never
  // sized is not attached to for nothing.
  // ponytail: a closed tab's id stays, like refs above.
  const sized = new Set<number>();

  // Laid out at the view's own size before clearing, or a hidden tab stays a phone's width (browser-decision-6).
  async function emulate(id: number, size: ViewportSize | null): Promise<void> {
    if (size === null && !sized.has(id)) return;
    // Marked before the send: a resize that times out still lands, and the protocol runs one tab's
    // commands in order, so the worst a failed resize costs is one clear on release.
    if (size !== null) sized.add(id);
    await pages.send(id, 'Emulation.setDeviceMetricsOverride', { ...(size ?? pages.size(id)), deviceScaleFactor: 0, mobile: false });
    if (size !== null) return;
    await pages.send(id, 'Emulation.clearDeviceMetricsOverride');
    sized.delete(id);
  }

  // A picture through the protocol, which draws a hidden view (browser-decision-6). A clip is in the
  // page's own coordinates, past the viewport's top when the page is scrolled.
  async function shot(id: number, options: { captureBeyondViewport?: boolean; clip?: Record<string, number> } = {}): Promise<Buffer> {
    const answer = await pages.send(id, 'Page.captureScreenshot', { format: 'png', ...options });
    return Buffer.from(isRecord(answer) && typeof answer.data === 'string' ? answer.data : '', 'base64');
  }

  async function sendToNode(id: number, method: string, { session, node }: PageNode, extra: Record<string, unknown> = {}): Promise<unknown> {
    try {
      return await pages.send(id, method, { ...extra, backendNodeId: node }, session);
    } catch (error) {
      const text = failureText(error);
      if (!STALE_NODE.test(text)) throw error;
      throw new Error(`the element is not on the page as the last snapshot saw it (${text}); take a new snapshot`, { cause: error });
    }
  }

  // The middle of the element on the page, scrolled into view first.
  // In the node's frame's coordinates, which a mouse event sent through its session lands at.
  async function middleOf(id: number, node: PageNode): Promise<{ x: number; y: number }> {
    await sendToNode(id, 'DOM.scrollIntoViewIfNeeded', node);
    const box = await sendToNode(id, 'DOM.getBoxModel', node);
    const quad = isRecord(box) && isRecord(box.model) && Array.isArray(box.model.content) ? box.model.content as number[] : [];
    if (quad.length < 8) throw new Error('the element has no box on the page; take a new snapshot');
    return { x: (quad[0] + quad[4]) / 2, y: (quad[1] + quad[5]) / 2 };
  }

  // The page's own object for the node, for a function run on it.
  async function objectIdOf(id: number, node: PageNode): Promise<string | undefined> {
    const resolved = await sendToNode(id, 'DOM.resolveNode', node);
    const objectId = isRecord(resolved) && isRecord(resolved.object) ? resolved.object.objectId : undefined;
    return typeof objectId === 'string' ? objectId : undefined;
  }

  async function caretToEnd(id: number, node: PageNode): Promise<void> {
    const objectId = await objectIdOf(id, node);
    if (objectId !== undefined) await pages.send(id, 'Runtime.callFunctionOn', { objectId, functionDeclaration: CARET_TO_END }, node.session);
  }

  async function focusedField(id: number): Promise<string | null> {
    const found = await evaluate(id, FOCUSED_FIELD);
    if ('thrown' in found) throw new Error(`what has focus in tab ${id} could not be read: ${found.thrown}`);
    return typeof found.value === 'string' ? found.value : null;
  }

  async function act(id: number, done: PageAct): Promise<void> {
    if (done.kind === 'click') {
      const { x, y } = await middleOf(id, done.node);
      for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
        await pages.send(id, 'Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: type === 'mouseMoved' ? 0 : 1 }, done.node.session);
      }
      return;
    }
    // Chromium sets the files and fires the input's input and change events, as a person's pick does.
    if (done.kind === 'upload') {
      await sendToNode(id, 'DOM.setFileInputFiles', done.node, { files: done.files });
      return;
    }
    if (done.node !== null) await sendToNode(id, 'DOM.focus', done.node);
    const session = done.node?.session ?? '';
    // Without a node the text goes in at the page's own caret, over what it has selected.
    if (done.kind === 'type') {
      if (done.node !== null) await caretToEnd(id, done.node);
      await pages.send(id, 'Input.insertText', { text: done.text }, session);
      return;
    }
    const { key, code, keyCode, text } = done.key;
    const shared = { key, code, windowsVirtualKeyCode: keyCode, nativeVirtualKeyCode: keyCode };
    await pages.send(id, 'Input.dispatchKeyEvent', { type: text === undefined ? 'rawKeyDown' : 'keyDown', ...shared, ...(text === undefined ? {} : { text }) }, session);
    await pages.send(id, 'Input.dispatchKeyEvent', { type: 'keyUp', ...shared }, session);
  }

  async function fileInputOf(id: number, node: PageNode): Promise<{ multiple: boolean } | null> {
    const described = await sendToNode(id, 'DOM.describeNode', node);
    const element = isRecord(described) && isRecord(described.node) ? described.node : {};
    return fileInput(element.nodeName, element.attributes);
  }

  // Whether a click on the node submits its form: a submit or image input, a button of type submit,
  // or a button with no type inside a form, which submits by default.
  async function submitsForm(id: number, node: PageNode): Promise<boolean> {
    const objectId = await objectIdOf(id, node);
    if (objectId === undefined) return false;
    const answer = await pages.send(id, 'Runtime.callFunctionOn', { objectId, functionDeclaration: SUBMITS_FORM, returnByValue: true }, node.session);
    return isRecord(answer) && isRecord(answer.result) && answer.result.value === true;
  }

  // The file input a click on the node opens a file chooser for, the chooser caught so no dialog
  // shows: a button whose page makes its <input type=file> only on the click. Only while it waits is
  // a chooser caught, so a person's own click in the tab still opens the dialog. A frame from another
  // site opens its chooser in its own session, which alone catches it.
  async function chooserOf(id: number, node: PageNode): Promise<{ node: PageNode; multiple: boolean } | null> {
    const { session } = node;
    await pages.send(id, 'Page.enable', {}, session);
    await pages.send(id, 'Page.setInterceptFileChooserDialog', { enabled: true }, session);
    try {
      const opened = pages.next(id, 'Page.fileChooserOpened', CHOOSER_WAIT_MS, session);
      await act(id, { kind: 'click', node });
      const chooser = await opened;
      return chooser !== null && typeof chooser.backendNodeId === 'number'
        ? { node: { session, node: chooser.backendNodeId }, multiple: chooser.mode === 'selectMultiple' }
        : null;
    } finally {
      await pages.send(id, 'Page.setInterceptFileChooserDialog', { enabled: false }, session);
    }
  }

  async function read(id: number, { maxTokens, selector, scroll, find }: ReadOptions): Promise<string | Refused> {
    const pattern = find === null ? null : findPattern(find);
    if (isRefused(pattern)) return pattern;
    if (scroll) await evaluate(id, `(${SCROLL_SCRIPT})(${LAZY_STEPS})`).catch(() => undefined);
    const page = await evaluate(id, `(${READ_SCRIPT})(${JSON.stringify(selector)})`);
    if ('thrown' in page) return { refused: selector === null ? `tab ${id}'s page could not be read: ${page.thrown}` : notASelector(selector, page.thrown) };
    const value = page.value as ReaderPage;
    if (selector !== null && value.tree === null) return noMatch(id, selector);
    const budget = maxTokens ?? DEFAULT_READ_TOKENS;
    if (find !== null && pattern !== null) {
      const found = findInPage(value, find, pattern, budget);
      if (isRefused(found)) return found;
      return foundText(id, found, find, budget, shortForPage(found.pageTokens, value.screens, { scroll, selector }));
    }
    const reading = readPage(value, budget);
    return readingText(id, reading, budget, shortForPage(reading.tokens, value.screens, { scroll, selector }));
  }

  // The page's whole length at its own width, drawn past the viewport, and a note when it is too
  // tall to read once shrunk (shot-size.ts).
  async function fullShot(id: number): Promise<{ picture: Buffer; note: string | null }> {
    const metrics = await pages.send(id, 'Page.getLayoutMetrics');
    const content = isRecord(metrics) && isRecord(metrics.cssContentSize) ? metrics.cssContentSize : {};
    const width = Math.min(Math.ceil(Number(content.width) || 0), WIDEST_SHOT);
    const pageHeight = Math.ceil(Number(content.height) || 0);
    const height = Math.min(pageHeight, TALLEST_SHOT);
    if (width === 0 || height === 0) return { picture: await shot(id), note: null };
    const picture = await shot(id, { captureBeyondViewport: true, clip: { x: 0, y: 0, width, height, scale: 1 } });
    return { picture, note: unreadableShotNote(width, height, pageHeight) };
  }

  async function elementShot(id: number, selector: string): Promise<Buffer | Refused> {
    const box = await evaluate(id, `(() => { const element = document.querySelector(${JSON.stringify(selector)}); if (!element) return null;`
      + ` element.scrollIntoView({ block: 'center' }); const box = element.getBoundingClientRect();`
      + ' return { x: box.x + scrollX, y: box.y + scrollY, width: box.width, height: box.height }; })()');
    if ('thrown' in box) return { refused: notASelector(selector, box.thrown) };
    if (!isRecord(box.value)) return noMatch(id, selector);
    const [x, y, width, height] = [box.value.x, box.value.y, box.value.width, box.value.height].map((side) => Math.max(0, Math.round(Number(side) || 0)));
    if (width === 0 || height === 0) return { refused: `${selector} in tab ${id} has no size on screen` };
    return shot(id, { clip: { x, y, width, height, scale: 1 } });
  }

  async function screenshot(id: number, { full, element }: ShotOptions): Promise<string | Refused> {
    const { picture, note } = full && element === null ? await fullShot(id)
      : { picture: element !== null ? await elementShot(id, element) : await shot(id), note: null };
    if (isRefused(picture)) return picture;
    if (picture.length === 0) return { refused: `tab ${id} drew nothing to take a picture of` };
    // The path stays the first line: the MCP tool answers with the picture it names (mcp-server.ts).
    const file = await save(id, 'png', picture);
    return note === null ? file : `${file}\n${note}`;
  }

  // What the tab shows, for a wait that ran out: a failed load is why nothing it waited for came.
  // Never waits on a load still on its way, so a wait's `--timeout` bounds it.
  function showing(id: number): string {
    const found = tabFound(allBrowsers(), id);
    return isRefused(found) ? found.refused : showingText(id, found.tab, pages.failure(id));
  }

  // Where open and go leave the agent, once the load they began ends: a failed one refused with why,
  // else the page read when the command asked for it, else nothing to add.
  async function arrived(id: number, reading: ReadOptions | null): Promise<string | Refused> {
    const failure = await pages.landed(id);
    if (failure !== null) return { refused: failedText(id, failure) };
    if (reading === null) return '';
    await pages.loaded(id);
    return read(id, reading);
  }

  // Whether `check`, a function's source, came true within the seconds, looked for LOOK_MS at a time.
  async function waited(id: number, check: string, seconds: number, place: ScriptPlace): Promise<{ value: unknown } | { thrown: string }> {
    let found: { value: unknown } | { thrown: string } = { value: false };
    for (let left = seconds * 1000; left > 0 && 'value' in found && found.value !== true; left -= LOOK_MS) {
      found = await evaluate(id, `(${WAIT_SCRIPT})(${check}, ${Math.min(left, LOOK_MS)})`, place);
    }
    return found;
  }

  // The script's last expression's value, a promise or thenable it answers awaited, each step
  // given `seconds`. replMode lets it await at its top level; the script runs in a block of its own
  // (script-block.ts). A value that is an object is held by reference until read.
  async function scriptAnswer(id: number, script: string, { session, contextId }: ScriptPlace, seconds: number): Promise<{ value: unknown } | { thrown: string }> {
    const ran = await pages.send(id, 'Runtime.evaluate', { expression: scriptBlock(script), awaitPromise: true, replMode: true, objectGroup: SCRIPT_GROUP, contextId }, session, seconds);
    const objectId = isRecord(ran) && !isRecord(ran.exceptionDetails) && isRecord(ran.result) ? ran.result.objectId : undefined;
    if (typeof objectId !== 'string') return evaluated(ran);
    try {
      return evaluated(await pages.send(id, 'Runtime.callFunctionOn', { objectId, functionDeclaration: SETTLED, awaitPromise: true, returnByValue: true }, session, seconds));
    } finally {
      void pages.send(id, 'Runtime.releaseObjectGroup', { objectGroup: SCRIPT_GROUP }, session).catch(() => undefined);
    }
  }

  // Where a script runs: the page itself, or the frame of the last snapshot `name` names.
  async function placeOf(id: number, name: string | null): Promise<ScriptPlace | Refused> {
    if (name === null) return PAGE_ITSELF;
    const frame = frames.get(id)?.get(name);
    if (frame === undefined) return { refused: `tab ${id}'s last snapshot has no frame ${name}; take one with \`browser snapshot ${id}\`` };
    return await scriptPlaceOf(pages, id, frame) ?? frameLeft(id, name);
  }
  const frameLeft = (id: number, name: string): Refused => ({ refused: `frame ${name} has left tab ${id}'s page; take a new snapshot` });

  // A frame from another site that navigated since the snapshot took its session with it: the
  // protocol's "no session" is said as the frame having left, as a stale ref is. Either answer says
  // when the tab draws no frames (page-drawing.ts); a page that does not say in two seconds
  // counts as drawing.
  async function runScript(id: number, script: string, options: ScriptOptions): Promise<string | Refused> {
    try {
      const answer = await runScriptIn(id, script, options);
      return withDrawingNote(answer, id, await drewFrame(evaluate(id, DREW_FRAME_SCRIPT)));
    } catch (error) {
      if (options.frame === null || !STALE_NODE.test(failureText(error))) throw error;
      return frameLeft(id, options.frame);
    }
  }

  // The script's answer, once its waits are met: a string as it is, anything else as JSON, printed
  // when short and else saved to a file whose path is printed, so a long answer never fills a
  // session (browser-decision-7); written to `out` whatever its length when one is named.
  async function runScriptIn(id: number, script: string, { waitFor, until, timeout, out, frame }: ScriptOptions): Promise<string | Refused> {
    await pages.loaded(id);
    const place = await placeOf(id, frame);
    if (isRefused(place)) return place;
    const seconds = timeout ?? WAIT_SECONDS;
    if (waitFor !== null) {
      const found = await waited(id, `() => document.querySelector(${JSON.stringify(waitFor)})`, seconds, place);
      if ('thrown' in found) return { refused: notASelector(waitFor, found.thrown) };
      if (found.value !== true) return { refused: `nothing in tab ${id} matched ${waitFor} in ${seconds} seconds; ${showing(id)}` };
    }
    if (until !== null) {
      // The newline ends a comment the expression closes with, so it does not swallow the bracket.
      const found = await waited(id, `async () => (${until}\n)`, seconds, place);
      if ('thrown' in found) return { refused: `tab ${id}'s --until threw: ${found.thrown}` };
      if (found.value !== true) return { refused: `${until} was not true in tab ${id} in ${seconds} seconds; ${showing(id)}` };
    }
    let answer: Awaited<ReturnType<typeof evaluate>>;
    try {
      // A `--timeout` under the protocol's own wait is for the waits above: it never cuts a script
      // shorter than one with no `--timeout` gets.
      answer = await scriptAnswer(id, script, place, Math.max(timeout ?? 0, PROTOCOL_SECONDS));
    } catch (error) {
      if (!(error instanceof PageTimeout)) throw error;
      // Handled off the page's thread, so it stops a busy loop. It ends the current or else the next
      // execution, and answers only when one ends: the throwaway `0` is that next one, so a
      // termination meant for a script that is awaiting never reaches page code, and neither waits.
      await Promise.all([
        pages.send(id, 'Runtime.terminateExecution', {}, place.session).catch(() => undefined),
        pages.send(id, 'Runtime.evaluate', { expression: '0', contextId: place.contextId }, place.session).catch(() => undefined),
      ]);
      const longer = error.seconds < LONGEST_WAIT_SECONDS ? `; --timeout gives a script up to ${LONGEST_WAIT_SECONDS}` : '';
      return { refused: `tab ${id}'s script did not answer in ${error.seconds} seconds: one still running was stopped,`
        + ` but one awaiting a timer or promise was not, and \`browser reload\` ends it${longer}` };
    }
    if ('thrown' in answer) return { refused: `tab ${id}'s script threw: ${answer.thrown}${unfinishedNote(answer.thrown)}` };
    if (answer.value === undefined) return `tab ${id}'s script answered nothing`;
    const isText = typeof answer.value === 'string';
    const text = isText ? answer.value as string : JSON.stringify(answer.value, null, 2);
    if (out !== null) {
      const failed = await writeFile(out, text).then(() => null, failureText);
      return failed === null ? `tab ${id}'s script answered ${text.length} characters: ${out}` : { refused: `tab ${id}'s answer could not be written to ${out}: ${failed}` };
    }
    if (text.length <= INLINE_ANSWER_CHARACTERS) return `tab ${id}'s script answered:\n${text}`;
    const file = await save(id, isText ? 'txt' : 'json', text);
    return `tab ${id}'s script answered ${text.length} characters: ${file}\nits first ${ANSWER_HEAD_CHARACTERS}:\n${text.slice(0, ANSWER_HEAD_CHARACTERS)}`;
  }

  async function save(id: number, extension: string, content: string | Buffer): Promise<string> {
    await mkdir(folder, { recursive: true, mode: 0o700 });
    await dropOldFiles(folder, now());
    const file = path.join(folder, `tab-${id}-${new Date(now()).toISOString().replace(/[:.]/g, '-')}.${extension}`);
    await writeFile(file, content, { mode: 0o600, flag: 'wx' });
    return file;
  }

  // Every <input type=file> in the session's documents, shown or hidden (page-snapshot.ts says why),
  // by the frame it is in, the session's top one or a same-process frame under it, whose element
  // names it; and in shadow roots, which a querySelectorAll does not reach. And each radio's group,
  // as the browser keys it: its form, or else its document or shadow root, and its name, a radio
  // with none a group of its own, each keyed by its session, whose node ids another's may share. A
  // `form` attribute naming another form is not read. Getting the whole document turns on the DOM
  // domain, which would then send every later change of the page to main for the tab's life: it is
  // turned off again, as refs are backend node ids, which the DOM methods take without it.
  async function formInputsOf(id: number, session: string, top: string | null): Promise<{ files: Map<string | null, FileInputNode[]>; radioGroups: Map<number, string> }> {
    let document: unknown;
    try {
      document = await pages.send(id, 'DOM.getDocument', { depth: -1, pierce: true }, session);
    } finally {
      await pages.send(id, 'DOM.disable', {}, session).catch(() => undefined);
    }
    const files = new Map<string | null, FileInputNode[]>();
    const radioGroups = new Map<number, string>();
    const walk = (node: unknown, scope: string, frame: string | null): void => {
      if (!isRecord(node)) return;
      const backendNodeId = typeof node.backendNodeId === 'number' ? node.backendNodeId : undefined;
      const named = attributesOf(node.attributes);
      if (fileInput(node.nodeName, node.attributes) !== null && backendNodeId !== undefined) {
        const found = files.get(frame) ?? [];
        files.set(frame, found);
        found.push({ node: backendNodeId, name: named.get('name') || named.get('id') || '' });
      }
      if (node.nodeName === 'INPUT' && named.get('type')?.toLowerCase() === 'radio' && backendNodeId !== undefined) {
        const name = named.get('name') ?? '';
        radioGroups.set(backendNodeId, `${session} ${name === '' ? `radio ${backendNodeId}` : `${scope} ${name}`}`);
      }
      const inner = node.nodeName === 'FORM' ? `form ${backendNodeId}` : scope;
      if (Array.isArray(node.children)) for (const child of node.children) walk(child, inner, frame);
      if (Array.isArray(node.shadowRoots)) for (const root of node.shadowRoots) walk(root, `root ${String(isRecord(root) ? root.backendNodeId : undefined)}`, frame);
      if (isRecord(node.contentDocument)) walk(node.contentDocument, `root ${String(node.contentDocument.backendNodeId)}`, typeof node.frameId === 'string' ? node.frameId : frame);
    };
    walk(isRecord(document) ? document.root : undefined, 'document', top);
    return { files, radioGroups };
  }

  // Each frame's tree, asked for apart: the page's own leaves its frames out. A session's top frame
  // is asked for with no id, the page's own as before frames were read. An inner frame that fails to
  // answer (an ad that navigated away, a renderer that hung) is read as empty, so it costs only its
  // own lines; the page's own still throws.
  async function look(id: number): Promise<{ found: PageFrame[]; frames: SnapshotFrame[] }> {
    const names = frameNames.get(id) ?? new Map<string, string>();
    frameNames.set(id, names);
    const found = await framesOf(pages, id, names);
    const tops = found.filter((frame) => frame.root);
    const unlessInner = <T>(frame: PageFrame, read: Promise<T>): Promise<T | undefined> => (frame.name === '' ? read : read.catch(() => undefined));
    const [trees, inputs] = await Promise.all([
      Promise.all(found.map((frame) => unlessInner(frame, pages.send(id, 'Accessibility.getFullAXTree', frame.root ? {} : { frameId: frame.frameId }, frame.session)))),
      Promise.all(tops.map((top) => unlessInner(top, formInputsOf(id, top.session, top.frameId)))),
    ]);
    const bySession = new Map(tops.map((top, index) => [top.session, inputs[index]]));
    return {
      found,
      frames: found.map((frame, index) => {
        const tree = trees[index];
        const { files, radioGroups } = bySession.get(frame.session) ?? { files: new Map(), radioGroups: new Map() };
        const nodes = isRecord(tree) && Array.isArray(tree.nodes) ? tree.nodes as AXNode[] : [];
        const top = frame.session === '' ? '' : found.find((each) => each.session === frame.session && each.root)?.frameId ?? frame.session;
        return { name: frame.name, session: frame.session, place: top, url: frame.url, nodes, fileInputs: files.get(frame.frameId) ?? [], radioGroups };
      }),
    };
  }

  // What every look owes the tab, answered or not: a look attaches each frame from another site
  // afresh (browser-decision-13), so every ref it lists is pointed at the session it is now reached
  // through, and its frames become the ones `eval --frame` names. Only an answered look is also
  // kept as the tab's last view.
  function repoint(id: number, found: readonly PageFrame[], view: PageView): Refs {
    const tabRefs = refsOf(id);
    repointRefs(tabRefs, view.listed);
    frames.set(id, new Map(found.map((frame) => [frame.name, frame])));
    return tabRefs;
  }

  // The element the selector first matches in the page itself, as a node the tree names.
  async function regionOf(id: number, selector: string): Promise<PageNode | Refused> {
    const found = await pages.send(id, 'Runtime.evaluate', { expression: `document.querySelector(${JSON.stringify(selector)})` });
    const answer = evaluated(found);
    if ('thrown' in answer) return { refused: notASelector(selector, answer.thrown) };
    const objectId = isRecord(found) && isRecord(found.result) ? found.result.objectId : undefined;
    if (typeof objectId !== 'string') return noMatch(id, selector);
    try {
      const described = await pages.send(id, 'DOM.describeNode', { objectId });
      const node = isRecord(described) && isRecord(described.node) ? described.node.backendNodeId : undefined;
      return typeof node === 'number' ? { session: '', node } : noMatch(id, selector);
    } finally {
      void pages.send(id, 'Runtime.releaseObject', { objectId }).catch(() => undefined);
    }
  }

  // The whole page, or the region the options name: inside the selector's element, or the elements
  // under the same section as the ref, in its frame. A refused one still repoints the tab's refs and
  // frames, but leaves its last view as it was: the agent never read this look, so the next act's
  // changes are still told against the last.
  async function snapshot(id: number, { selector, near }: SnapshotOptions = { selector: null, near: null }): Promise<string | Refused> {
    const [region, seen] = await Promise.all([selector === null ? undefined : regionOf(id, selector), look(id)]);
    const view = viewOf(seen.frames, isRefused(region) ? undefined : region);
    const tabRefs = repoint(id, seen.found, view);
    if (isRefused(region)) return region;
    let listed: Listed[] = view.listed;
    let label: string | null = null;
    if (selector !== null) {
      listed = listed.filter((each) => each.inRegion);
      label = `in ${selector}`;
    } else if (near !== null) {
      const around = view.listed.find((each) => tabRefs.byKey.get(each.key) === near);
      if (around === undefined) return { refused: `${near} is not on tab ${id}'s page now; take a whole snapshot` };
      listed = listed.filter((each) => each.frame === around.frame && each.section === around.section);
      label = `near ${near}`;
    }
    views.set(id, view);
    return snapshotText(id, listed, tabRefs, seen.frames, label);
  }

  // What changed on the page since the agent last saw it (page-changes.ts), once it had a moment to
  // answer the act and any load the act began is done.
  async function changesAfter(id: number, target: PageNode | null): Promise<string> {
    await delay(SETTLE_MS);
    await pages.loaded(id);
    const before = views.get(id) ?? null;
    const { found, frames: seen } = await look(id);
    const view = viewOf(seen);
    const tabRefs = repoint(id, found, view);
    views.set(id, view);
    const acted = target === null ? undefined : before?.listed.find((each) => each.node.session === target.session && each.node.node === target.node);
    return changesBetween(before, view, tabRefs, acted?.key ?? null).join('\n');
  }

  // Each read, for the tab the pane names, once it is the pane's.
  const reading = <Options>(run: (id: number, options: Options) => Promise<string | Refused>) =>
    async (pane: string, tab: number, options: Options): Promise<string | Refused> => {
      const found = heldTab(allBrowsers(), pane, tab);
      return isRefused(found) ? found : run(tab, options);
    };
  // A read of the page's content waits for a load on its way (page-loaded.ts says why).
  const readingPage = <Options>(run: (id: number, options: Options) => Promise<string | Refused>) =>
    reading(async (id: number, options: Options) => { await pages.loaded(id); return run(id, options); });

  return {
    // The ports the page actions are given (browser-ports.ts).
    ports: { emulate, act, focusedField, changesAfter, fileInputOf, submitsForm, chooserOf, runScript, refsOf: (id: number): ReadonlyMap<string, PageNode> => refsOf(id).byRef },
    reads: {
      tabs: (pane: string, projectPath: string): string => tabLines(allBrowsers().get(projectPath) ?? NO_TABS, pane),
      read: readingPage(read),
      arrived: reading(arrived),
      screenshot: readingPage(screenshot),
      snapshot: readingPage(snapshot),
      console: reading(async (id) => pages.logOf(id)?.consoleText(id) ?? ''),
      network: reading(async (id) => pages.logOf(id)?.networkText(id) ?? ''),
    },
  };
}

export type BrowserReads = ReturnType<typeof browserPage>['reads'];
export type BrowserPagePorts = ReturnType<typeof browserPage>['ports'];
