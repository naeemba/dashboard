import { icon } from '../app/icons';
import { renderMarkdown } from './chat-markdown';
import type { FileChange } from '../../shared/agents/agent-record';
import { changeDiff, todoChecklist, toolDiff, toolSummary } from './chat-tools';
import { baseName } from '../../shared/app/base-name';
import type { DiffLine } from '../../shared/app/line-diff';
import { safeImage } from '../../shared/app/safe-image';
import { pdfMentions, pdfOfTool } from '../../shared/chat/chat-pdf';
import { foldedMessage } from './chat-fold';
import { drawnStampAt, stampText } from './chat-stamp';
import { linkMenuButton } from './chat-link-menu';
import { linkPanes } from './chat-pane-links';
import { reportLine } from './report-line';
import { heldNoticesList } from '../../shared/chat/held-notices';
import { usageParts } from '../../shared/chat/chat-tasks';
import { imageDataUrl, type ChatEntry, type ChatImage, type Stamp, type ToolResult } from '../../shared/chat/chat-transcript';
import { EMPTY_LOG } from '../../shared/jobs/job-result';
import { addedBefore, takenByCalls } from './chat-earlier';
import { registeredBy, screenEntries } from '../../shared/chat/chat-job-results';
import { JOB_MARKS, registeredCard, resultCard, type JobCard } from './chat-job';
import { listedJobs } from './chat-job-view';
import { copyPaste, type PasteCopy } from './chat-paste-copy';
import { showDiagram } from './chat-diagram-view';
import '@fontsource/vazirmatn/arabic-400.css';
import '@fontsource/vazirmatn/arabic-600.css';
import '@fontsource/vazirmatn/arabic-700.css';
import './chat-direction.css';

// One entry of the conversation as DOM. What it draws was decided in chat-transcript.ts, chat-tools.ts
// and chat-markdown.ts; this only builds the elements.
//
// The expensive half of an entry is left for later: markdown and highlighting for a block of text, the
// diff and output for a tool call. `fill` does it, and the view calls it when the entry comes near the
// screen, so a long conversation read back from disk costs a row of empty boxes until it is scrolled.

export type DrawnEntry = { entry: ChatEntry; element: HTMLElement; fill: (() => void) | null };

function images(list: ChatImage[]): HTMLImageElement[] {
  return list.flatMap((picture) => {
    const source = safeImage(imageDataUrl(picture));
    if (!source) return [];
    const image = document.createElement('img');
    image.className = 'chat-image';
    image.decoding = 'async';
    image.src = source;
    return [image];
  });
}

// A PDF the conversation names, as a tile the size of a line. Its path is kept on it for the view,
// which asks main for the file when the tile is clicked or the image key is pressed on its entry.
export const PDF_TILE = 'chat-pdf';

function pdfTile(file: string): HTMLElement {
  const tile = document.createElement('div');
  tile.className = PDF_TILE;
  tile.dataset.path = file;
  tile.title = file;
  const kind = document.createElement('b');
  kind.textContent = '[PDF File]';
  const name = document.createElement('span');
  name.className = PDF_TILE_NAME;
  tile.append(kind, name);
  pdfTileState(tile, null);
  return tile;
}

const PDF_TILE_NAME = 'chat-pdf-name';

// What a tile says after main was asked for its file: the name alone once the file opened, or the
// name and why main would not hand it over. A file that turns up later clears the reason.
export function pdfTileState(tile: HTMLElement, refused: string | null): void {
  const name = baseName(tile.dataset.path ?? '');
  tile.querySelector(`.${PDF_TILE_NAME}`)?.replaceChildren(refused === null ? name : `${name} — ${refused}`);
}

// A copy button in a code block's corner, for what the block holds. It shows a tick for a moment once
// the text is on the clipboard. The button sits in a wrapper around the block, not in it: the block
// scrolls sideways, and a button inside would scroll away with a long line. A block already in the
// page is swapped for its wrapper in place.
function withCopy(pre: HTMLElement): HTMLElement {
  // Read now, not on the click: links put in the text later change its words.
  const text = ((pre.querySelector('code') ?? pre).textContent ?? '').replace(/\n$/, '');
  const wrapper = document.createElement('div');
  wrapper.className = 'chat-block';
  pre.replaceWith(wrapper);
  const button = copyButton('chat-copy', 'Copy', () => icon('copy'), () => navigator.clipboard.writeText(text));
  wrapper.append(pre, button);
  return wrapper;
}

// A button that copies, showing a tick for a moment once it has, then its face again.
function copyButton(className: string, title: string, face: () => Node, copy: () => Promise<void>): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.title = title;
  button.setAttribute('aria-label', title);
  button.append(face());
  let reverting = 0;
  button.addEventListener('click', () => {
    void copy().then(() => {
      button.replaceChildren(icon('copied'));
      button.classList.add('copied');
      window.clearTimeout(reverting);
      reverting = window.setTimeout(() => {
        button.replaceChildren(face());
        button.classList.remove('copied');
      }, 1200);
    });
  });
  return button;
}

// Each paste key's button, by the key's command: what the key presses in the selected message.
export const PASTE_FACES: Record<PasteCopy, { className: string; title: string; face: string }> = {
  'copy-rich': { className: 'chat-paste-rich', title: 'Copy as rich text, for Jira', face: 'Copy' },
  'copy-markdown': { className: 'chat-paste-markdown', title: 'Copy as markdown, for Notion and Slack', face: 'MD' },
};

// A paste box's two buttons, beside its label: Copy as rich text for Jira, MD as the markdown Claude
// wrote for Notion and Slack (chat-decision-20). Not `.chat-copy`, so the copy key's walk over code
// blocks never lands on them; the paste keys walk these. The /btw sheet draws its answer's with it too.
export function withPasteCopy(box: HTMLElement): void {
  const source = box.dataset.source ?? '';
  const direction = box.querySelector<HTMLElement>('.chat-paste-body')?.dir === 'rtl' ? 'rtl' : 'auto';
  box.querySelector('.chat-paste-head')?.append(...Object.entries(PASTE_FACES).map(([as, { className, title, face }]) =>
    copyButton(className, title, () => document.createTextNode(face), () => copyPaste(source, as as PasteCopy, direction))));
}

// Finished markdown drawn into an element, each code block with its copy button, a mermaid one as its
// diagram, and each paste box with its two buttons.
function markdownInto(element: HTMLElement, text: string): void {
  element.innerHTML = renderMarkdown(text);
  element.querySelectorAll('a[href^="http"]').forEach((link) => link.after(linkMenuButton()));
  element.querySelectorAll('pre').forEach((pre) => {
    withCopy(pre);
    showDiagram(pre);
  });
  // After the code blocks, whose copy buttons and diagrams take the text as written.
  linkPanes(element);
  element.querySelectorAll<HTMLElement>('.chat-paste').forEach(withPasteCopy);
}

function preformatted(className: string, text: string): HTMLPreElement {
  const pre = document.createElement('pre');
  pre.className = className;
  pre.textContent = text;
  linkPanes(pre);
  return pre;
}

// A change as a block of lines, each marked kept, removed or added.
export function diffBlock(diff: DiffLine[]): HTMLElement {
  const pre = document.createElement('pre');
  pre.className = 'chat-diff';
  pre.append(...diff.map((line) => {
    const row = document.createElement('span');
    row.className = { ' ': 'diff-same', '-': 'diff-removed', '+': 'diff-added', '…': 'diff-gap' }[line.sign];
    row.textContent = line.sign === '…' ? '…\n' : `${line.sign} ${line.text}\n`;
    return row;
  }));
  return pre;
}

// What a subagent did, under the call that started it: what it said, and each tool it called as its
// one line. Nothing in it unfolds, since the selection keys walk only the main conversation; a
// subagent's own subagent shows its steps under its line, indented. A subagent's every message redraws
// its call, so a step already drawn is moved into the new body rather than rendered again; notices,
// which can be one shared object, are drawn fresh.
const drawnSteps = new WeakMap<ChatEntry, HTMLElement>();

function stepsOf(steps: ChatEntry[]): HTMLElement {
  const element = document.createElement('div');
  element.className = 'chat-steps';
  for (const step of steps) {
    if (step.kind === 'tool') {
      element.append(toolLine('div', step));
      if (step.steps?.length) element.append(stepsOf(step.steps));
      continue;
    }
    // A notice is cheap to draw and may be one shared object (every "Stopped." is), and a cached
    // element can sit in only one place, so notices are drawn fresh each time.
    if (step.kind === 'notice') {
      element.append(drawEntry(step, undefined).element);
      continue;
    }
    let drawn = drawnSteps.get(step);
    if (!drawn) {
      const fresh = drawEntry(step, undefined);
      fresh.fill?.();
      drawn = fresh.element;
      drawnSteps.set(step, drawn);
    }
    element.append(drawn);
  }
  return element;
}

const todoMark = { pending: '☐', in_progress: '◐', completed: '☑' };

// The call itself, what a subagent it started did, then what came back. A file tool shows its change
// as a diff, a plan put up for approval reads as the document it is, a TodoWrite list as a checklist; anything else shows its input,
// which for Bash is the whole command rather than the first line the summary had room for.
export function toolBody(name: string, input: Record<string, unknown>, result: ToolResult | null, steps: ChatEntry[] = [], changes?: FileChange[]): HTMLElement[] {
  const diff = toolDiff(name, input);
  const parts: HTMLElement[] = [];
  const todos = todoChecklist(name, input);
  const pdf = pdfOfTool(name, input);
  if (pdf) parts.push(pdfTile(pdf));
  if (name === 'ExitPlanMode' && typeof input.plan === 'string') {
    const plan = document.createElement('div');
    plan.className = 'chat-plan chat-text';
    markdownInto(plan, input.plan);
    parts.push(plan);
  } else if (todos) {
    const list = document.createElement('ul');
    list.className = 'chat-todos';
    list.append(...todos.map((todo) => {
      const item = document.createElement('li');
      item.className = `todo-${todo.status}`;
      item.textContent = `${todoMark[todo.status]} ${todo.text}`;
      return item;
    }));
    parts.push(list);
  } else if (changes) {
    for (const change of changes) parts.push(paragraph(change.files.map((file) => file.path).join(', ')), withCopy(diffBlock(changeDiff(change))));
  } else if (diff) {
    parts.push(withCopy(diffBlock(diff)));
  } else if (Object.keys(input).length > 0) {
    parts.push(withCopy(preformatted('chat-input', typeof input.command === 'string' ? input.command : JSON.stringify(input, null, 2))));
  }
  if (steps.length > 0) parts.push(stepsOf(steps));
  if (result) {
    if (result.text) parts.push(withCopy(preformatted(result.isError ? 'chat-output chat-error' : 'chat-output', result.text)));
    parts.push(...images(result.images));
  }
  return parts;
}

// A call's or a job's mark, name and what it is about, the start of its one line.
function lineParts(look: string, mark: string, name: string, about: string): HTMLElement[] {
  const state = document.createElement('span');
  state.className = `chat-tool-state ${look}`.trim();
  state.textContent = mark;
  const named = document.createElement('b');
  named.textContent = name;
  const summary = document.createElement('span');
  summary.className = 'chat-tool-summary';
  summary.textContent = about;
  return [state, named, summary];
}

// A call's one line: whether it finished, its name, what it was about, and for an Agent call what its
// agent has done, live while it runs and kept once it ends.
function toolLine(tag: 'summary' | 'div', entry: Extract<ChatEntry, { kind: 'tool' }>): HTMLElement {
  const line = document.createElement(tag);
  if (tag === 'div') line.className = 'chat-step-tool';
  const [look, mark] = entry.result === null ? ['running', '…'] : entry.result.isError ? ['failed', '✗'] : ['', '✓'];
  line.append(...lineParts(look, mark, entry.name, entry.about ?? toolSummary(entry.name, entry.input)));
  const usage = entry.usage ? usageParts(entry.usage).join(' · ') : '';
  if (usage) {
    const done = document.createElement('span');
    done.className = 'chat-tool-usage';
    done.textContent = usage;
    line.append(done);
  }
  return line;
}

// The link in a job's card that opens its log, which the screen's click handler reads.
export const JOB_LOG = 'chat-job-log';

// A job as its card: a mark for where it stands, its command, then its folder and its place in the
// queue or how it ended; unfolded, why it waits, the last lines its result carried, and its log.
// A card already drawn as it stands is left alone, so a running card's spinner keeps turning and a
// selection in it stays through a queue change that does not touch it.
function fillJobCard(element: HTMLDetailsElement, card: JobCard): void {
  const drawn = JSON.stringify(card);
  if (element.dataset.card === drawn) return;
  element.dataset.card = drawn;
  const summary = document.createElement('summary');
  const look = card.state === 'running' ? 'running chat-spinner' : card.state;
  summary.append(...lineParts(look, JOB_MARKS[card.state], card.command, [card.folder, card.standing].filter(Boolean).join(' · ')));
  const body: HTMLElement[] = [];
  if (card.waits !== null) body.push(paragraph(`Waits: ${card.waits}`));
  if (card.lines !== null) body.push(card.lines.length === 0 ? paragraph(EMPTY_LOG) : withCopy(preformatted('chat-output', card.lines.join('\n'))));
  if (card.log !== null) {
    const link = document.createElement('a');
    link.href = '#';
    link.className = JOB_LOG;
    link.dataset.job = card.id;
    link.dataset.log = card.log;
    link.textContent = `Full log: ${card.log}`;
    body.push(link);
  }
  element.replaceChildren(summary, ...body);
}

// A registered job's card is followed (`data-following`) until it ends; one that has ended stays as is.
function followed(element: HTMLDetailsElement, card: JobCard): void {
  if (card.state === 'passed' || card.state === 'failed' || card.state === 'cancelled') delete element.dataset.following;
  else element.dataset.following = card.id;
}

function jobEntry(entry: ChatEntry, card: JobCard): DrawnEntry {
  const element = document.createElement('details');
  element.className = 'chat-entry chat-tool chat-job';
  fillJobCard(element, card);
  return { entry, element, fill: null };
}

// Every card of a job still followed, on any screen, drawn again from the queue as last read.
export function redrawJobCards(): void {
  for (const element of document.querySelectorAll<HTMLDetailsElement>('details.chat-job[data-following]')) {
    const card = registeredCard(element.dataset.following ?? '', listedJobs());
    fillJobCard(element, card);
    followed(element, card);
  }
}

function toolEntry(entry: Extract<ChatEntry, { kind: 'tool' }>): DrawnEntry {
  // A call that registered a job is that job's card, kept live as it waits and runs, then holding its
  // result once it is typed in.
  const job = registeredBy(entry);
  if (job !== null) {
    const card = entry.job ? resultCard(entry.job) : registeredCard(job, listedJobs());
    const drawn = jobEntry(entry, card);
    followed(drawn.element as HTMLDetailsElement, card);
    return drawn;
  }
  const element = document.createElement('details');
  element.className = 'chat-entry chat-tool';
  element.append(toolLine('summary', entry));
  // The body is built the first time the call is unfolded, not before: most never are.
  let built = false;
  element.addEventListener('toggle', () => {
    if (!element.open || built) return;
    built = true;
    element.append(...toolBody(entry.name, entry.input, entry.result, entry.steps, entry.changes));
  });
  return { entry, element, fill: null };
}

// A message Claude Code injected, or Claude's thinking: one line with its title, unfolding to what it
// said in markdown; a failed hook's output unfolds as the terminal text it is.
function eventEntry(entry: Extract<ChatEntry, { kind: 'event' }>): DrawnEntry {
  if (entry.job) return jobEntry(entry, resultCard(entry.job));
  const element = document.createElement('details');
  element.className = 'chat-entry chat-event';
  const summary = document.createElement('summary');
  summary.textContent = entry.title;
  const body = document.createElement('div');
  body.className = 'chat-text';
  element.append(summary, body);
  element.addEventListener('toggle', () => {
    if (!element.open || body.childElementCount > 0) return;
    if (entry.verbatim) body.append(withCopy(preformatted('chat-output chat-error', entry.body)));
    else markdownInto(body, entry.body);
  });
  return { entry, element, fill: null };
}

// A notice in the thread, its markdown drawn. A finished worker's report folds to one line
// (report-line.ts) that the unfold key opens; the app's held notices are quiet rows, without the
// heading that is said to main. A worker's notice names its pane, which markdownInto links.
function noticeEntry(entry: Extract<ChatEntry, { kind: 'notice' }>): DrawnEntry {
  const line = reportLine(entry.text);
  if (line !== null) return { ...eventEntry({ kind: 'event', title: line, body: entry.text }), entry };
  const held = heldNoticesList(entry.text);
  const element = document.createElement('div');
  element.className = held === null ? 'chat-entry chat-notice' : 'chat-entry chat-notice chat-held';
  const body = document.createElement('div');
  body.className = 'chat-text';
  markdownInto(body, held ?? entry.text);
  element.append(body);
  return { entry, element, fill: null };
}

// The time and model above a message, kept on the element for the stylesheet to draw: filling a text
// entry replaces what is in it, and the attribute outlives that.
function stamped(element: HTMLElement, stamp: Stamp, previousAt: number | undefined): void {
  const said = stampText(stamp, previousAt);
  if (said) element.dataset.stamp = said;
}

function paragraph(text: string): HTMLParagraphElement {
  const said = document.createElement('p');
  said.textContent = text;
  linkPanes(said);
  return said;
}

// What you sent. A long one is folded like a tool call: its first lines are the summary, with a row
// counting the rest, and a click or the unfold key opens the whole of it.
function userEntry(entry: Extract<ChatEntry, { kind: 'user' }>, previousAt: number | undefined): DrawnEntry {
  const extras = [...pdfMentions(entry.text).map(pdfTile), ...images(entry.images)];
  const folded = foldedMessage(entry.text);
  const element = document.createElement('div');
  element.className = 'chat-entry chat-user';
  stamped(element, entry, previousAt);
  if (!folded) {
    element.append(paragraph(entry.text), ...extras);
    return { entry, element, fill: null };
  }
  // The attachments sit beside the fold, not in it: a closed <details> draws only its summary.
  const fold = document.createElement('details');
  fold.className = 'chat-folded';
  const summary = document.createElement('summary');
  const more = document.createElement('span');
  more.className = 'chat-more';
  more.textContent = `… ${folded.hidden} more lines`;
  summary.append(paragraph(folded.head), more);
  // The rest is built the first time it is unfolded: a pasted log is rarely read back.
  const rest = paragraph('');
  fold.append(summary, rest);
  fold.addEventListener('toggle', () => {
    if (fold.open && !rest.textContent) rest.textContent = folded.rest;
  });
  element.append(fold, ...extras);
  return { entry, element, fill: null };
}

// The part of a drawn entry the unfold key opens: a tool call or event is one, a long message holds one.
export function foldOf(element: HTMLElement): HTMLDetailsElement | null {
  if (element instanceof HTMLDetailsElement) return element;
  return element.querySelector<HTMLDetailsElement>(':scope > details.chat-folded');
}

// The entries drawn again where the object at a place is no longer the one drawn there, a fold
// that was open staying open. `insert` puts a new last entry on the page, and `later` takes an entry
// whose expensive half is still to fill. The main log and an agent's conversation both draw so.
export function redrawEntries(
  drawn: DrawnEntry[], entries: ChatEntry[], selected: number | null,
  insert: (element: HTMLElement) => void, later: (fresh: DrawnEntry & { fill: () => void }) => void,
): void {
  let previousAt: number | undefined;
  const shown = screenEntries(entries);
  shown.forEach((entry, index) => {
    const before = previousAt;
    previousAt = drawnStampAt(entry) ?? previousAt;
    if (drawn[index]?.entry === entry) return;
    const fresh = drawEntry(entry, before);
    const old = drawn[index];
    if (old) {
      const freshFold = foldOf(fresh.element);
      if (freshFold && foldOf(old.element)?.open) freshFold.open = true;
      old.element.replaceWith(fresh.element);
    } else {
      insert(fresh.element);
    }
    fresh.element.classList.toggle('selected', index === selected);
    if (fresh.fill) later({ ...fresh, fill: fresh.fill });
    drawn[index] = fresh;
  });
  // A list shorter than what is drawn, an agent's conversation gone with a reset, takes the rest away.
  for (const gone of drawn.splice(shown.length)) gone.element.remove();
}

// An entry no conversation holds, so whatever is drawn under it is drawn again.
const STALE: ChatEntry = { kind: 'notice', text: '' };

// The entries of a page read back, drawn above those already there, which are kept as they are with their
// folds, but for the job results the page's calls took. Answers how many were added, and where the taken ones
// were. The first stamp under the page is drawn again: it had the date, as the first.
export function drawEarlier(drawn: DrawnEntry[], entries: ChatEntry[], later: (fresh: DrawnEntry & { fill: () => void }) => void): { added: number; taken: number[] } {
  const shown = screenEntries(entries);
  const taken = takenByCalls(drawn.map((each) => each.entry), entries);
  for (const index of taken.toReversed()) drawn.splice(index, 1)[0].element.remove();
  const count = addedBefore(drawn.map((each) => each.entry), shown);
  if (count === 0) return { added: 0, taken };
  const dated = drawn.findIndex((each) => drawnStampAt(each.entry) !== undefined);
  if (dated !== -1) drawn[dated] = { ...drawn[dated], entry: STALE };
  const first = drawn[0].element;
  let previousAt: number | undefined;
  drawn.unshift(...shown.slice(0, count).map((entry) => {
    const fresh = drawEntry(entry, previousAt);
    previousAt = drawnStampAt(entry) ?? previousAt;
    first.before(fresh.element);
    if (fresh.fill) later({ ...fresh, fill: fresh.fill });
    return fresh;
  }));
  return { added: count, taken };
}

// `previousAt` is the time of the last entry above this one that draws a stamp (drawnStampAt), for
// the date on its stamp.
export function drawEntry(entry: ChatEntry, previousAt: number | undefined): DrawnEntry {
  if (entry.kind === 'tool') return toolEntry(entry);
  if (entry.kind === 'event') return eventEntry(entry);
  if (entry.kind === 'user') return userEntry(entry, previousAt);
  if (entry.kind === 'notice') return noticeEntry(entry);
  const element = document.createElement('div');
  element.className = `chat-entry chat-${entry.kind}`;
  if (entry.kind === 'shell') {
    // Nothing to copy when it printed nothing, so the placeholder gets no button.
    element.append(entry.text ? withCopy(preformatted('chat-output', entry.text)) : preformatted('chat-output', '(no output)'));
    return { entry, element, fill: null };
  }
  // Until it is filled the box holds the raw text, so a conversation scrolled fast still reads.
  element.textContent = entry.text;
  stamped(element, entry, previousAt);
  return {
    entry, element, fill: () => {
      markdownInto(element, entry.text);
    },
  };
}
