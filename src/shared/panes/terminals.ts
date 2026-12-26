import type { Mode } from '../keys/modes';

// A project's terminals are its main session and the worker panes beside it. The main session is
// always place 0, the Claude screen full height on the left, and never a pty; workers are numbered from 1 and come and go, so a project has
// as many as it has been given and the numbers of the ones still open never move. A worker that closes
// leaves its number free for the next one, which is what keeps the labels short.
export const MAIN_INDEX = 0;

// A worker rather than main or the editor: the panes that come and go.
export function isWorker(index: number): boolean {
  return index > MAIN_INDEX;
}

// The editor is numbered below the terminals rather than after them: workers have no last number, so
// anything counted from the end of them would one day be a worker's. The one place that says so: move
// it and every caller follows.
export const EDITOR_INDEX = -1;

// The terminal panel's shell, one per page, over whichever of its views is showing (panes-decision-10).
// Below the terminals for the editor's reason, and like it neither a worker nor started with its page.
export const PANEL_INDEX = -2;

export type Direction = 'left' | 'right' | 'up' | 'down';

// `slot` and `index` all the way through: the same pair paneFromId gives back and the same pair the
// renderer's pages carry, so one id is never described in two vocabularies.
export function terminalId(slot: number, index: number): string {
  return `${slot}:${index}`;
}

// The one spelling of a pane's name. The status bar and the bell's notification both say it, and a
// second literal in either place is a name that goes stale the day the panes are renamed.
//
// A pane running an agent in a worktree says which branch it is on, and a pane that has been named
// says its name. The number stays beside both — lose the numbering and the focus keys stop making
// sense — so each is added, never swapped in.
//
// The name leads: it is what tells one worker from the next at a glance, and the end of the status
// bar and of a folded bar is what a narrow pane drops first. Then the number, then the checkout.
// The editor, the terminal panel and the main session have names rather than numbers: none is one of the workers, and
// `terminal 1` beside a column of workers would read as the first of them.
// `after` is what follows the number: the checkout on the status bar, the usage limit on a frame.
export function paneLabel(index: number, after?: string, name?: string): string {
  const named = new Map([[EDITOR_INDEX, 'nvim'], [PANEL_INDEX, 'terminal panel'], [MAIN_INDEX, 'main']]);
  const base = named.get(index) ?? `terminal ${index + 1}`;
  return [name, base, after].filter((part) => part !== undefined).join(' · ');
}

const NAME_LIMIT = 40;

// What a pane is called, out of the three things that can call it something. A name you typed wins: a
// title is a hint and nothing more, because the shell rewrites it on every prompt — take it over a
// typed name and the name you chose is gone by the next `ls`. Between them is the name main gave the
// pane when it started work there (taskName): the task outlasts any title the agent's program sets,
// and is what tells one worker from the next at a glance.
//
// Blank is not a name. Clearing the typed name is how you go back to following the title, and a
// program is free to set the title to nothing, so neither may leave a pane reading ` · terminal 3`.
// The trim happens here, once, rather than at each of the three ends that store one.
//
// Cut to a length the two places a name is drawn can hold. A title is whatever the program in the
// pane printed — a zsh theme that titles the window with the full path, an agent saying what it is
// working on — and both the status bar's one line and the manager's row are flex rows that cannot
// shrink below their text. A hundred-character title there pushes the right end off the window, and
// the right end of the status bar is the part that says which pane is ringing. Cut once here, where
// every name arrives, rather than in each of them.
//
// Every name is a label only, never read back as an instruction, so it is made safe to print as one: a
// single line with no tabs or control characters (`pane list` is tab separated), and no format
// characters (a bidi override in a program's title turns the rest of the frame and the status bar
// around). Format characters are deleted rather than spaced, and the joiners kept: Persian writes a
// zero-width non-joiner inside a word, and an emoji family is held together by joiners.
export function paneName(pane: { typedName?: string; taskName?: string; title?: string }): string | undefined {
  const name = cleanName(pane.typedName) || cleanName(pane.taskName) || cleanName(pane.title) || undefined;
  if (name === undefined || name.length <= NAME_LIMIT) return name;
  return `${[...name].slice(0, NAME_LIMIT - 1).join('').trimEnd()}…`;
}

function cleanName(text: string | null | undefined): string | undefined {
  return text?.replace(/[\s\p{Cc}]+/gu, ' ').replace(/(?![\u200C\u200D])\p{Cf}/gu, '').trim();
}

// The name main gives a pane it starts work in: a card's title, `pane start --name`, or the first words
// of its prompt, made a name like any other (paneName). Undefined for nothing to say.
export function paneTaskLabel(text: string | null | undefined): string | undefined {
  return paneName({ taskName: text ?? undefined });
}

const ABOUT_WORDS = 8;

// What a prompt is about, in its first few words: the workers popup and `pane queue` say it.
export function workerAbout(prompt: string): string {
  const words = prompt.trim().split(/\s+/).filter(Boolean);
  return words.length > ABOUT_WORDS ? `${words.slice(0, ABOUT_WORDS).join(' ')}…` : words.join(' ');
}

// What main calls the pane it starts work in on a card (paneTaskLabel makes it a label): the card's
// title, a review's saying it is one so it reads apart from the pane that worked the card.
export function cardPaneName(card: { title: string; reviewing: boolean }): string {
  return card.reviewing ? `review: ${card.title}` : card.title;
}

// A `pane start` or `pane run`: its --name, else its card's title (a start works the card, never reviews
// it), else what its prompt's first line is about. The first line only: what the app adds to a prompt
// (a worktree's neighbours) follows it.
export function startName(typed: string | undefined, cardTitle: string | undefined, prompt: string): string {
  return typed ?? cardTitle ?? workerAbout(prompt.trim().split('\n')[0]);
}

// The branch a pane is on, or undefined when it is on the project's own checkout. Kept beside
// paneLabel because it is the other half of the same sentence: the caller asks which branch, then
// asks for the label that says so.
//
// Asked by the folder the pane's shell is in, not by the pane number on a record. A record names one
// pane, and two panes can end up in one worktree: an agent exits leaving its pane in the checkout, you
// type in it, and the card is shipped again onto a different pane. By the record, the pane you are
// typing in goes back to reading "terminal 3" while sitting in the branch's folder — which is the
// wrong-checkout mistake the branch is printed to prevent. By the folder, both panes say the branch.
export function branchOfPane(
  entries: readonly { worktreePath: string; branch: string }[],
  directory: string,
): string | undefined {
  return entries.find((entry) => entry.worktreePath === directory)?.branch;
}

// The inverse of terminalId. A notification is raised for one pane and carries that pane's id back
// when it is clicked, so this is what turns the id on the wire into somewhere to land.
export function paneFromId(id: string): { slot: number; index: number } {
  const [slot, index] = id.split(':').map(Number);
  return { slot, index };
}

// The one test of a pane id, `<slot>:<index>`, the spelling terminalId writes: the slot negative for
// the manager's page (MANAGER_SLOT), the index negative for the editor and the terminal panel. The source is
// unanchored so a pattern that finds a pane id inside longer text (pane-link.ts, done-report.ts) is
// built from it rather than spelling the id again.
export const PANE_ID_SOURCE = '-?\\d+:-?\\d+';
const PANE_ID = new RegExp(`^${PANE_ID_SOURCE}$`);

export function isPaneId(value: unknown): value is string {
  return typeof value === 'string' && PANE_ID.test(value);
}

// A pane id the session and browser commands act on: main's or a worker's. The commands never act on
// the editor or the terminal panel, so `pane close 2:-1` is refused as no pane id rather than closing nvim.
export function isCommandPaneId(value: unknown): value is string {
  return isPaneId(value) && paneFromId(value).index >= MAIN_INDEX;
}

// A pane a command may be asked from: the panel's shell too, since an agent started there runs jobs and
// uses the browser. Never the editor.
export function isAskerPaneId(value: unknown): value is string {
  return isPaneId(value) && paneFromId(value).index !== EDITOR_INDEX;
}

// The workers of one slot among these pane ids, ascending: main, the editor and the terminal
// panel left out.
export function workersOfSlot(ids: Iterable<string>, slot: number): number[] {
  return [...ids].map(paneFromId)
    .filter((pane) => pane.slot === slot && isWorker(pane.index))
    .map((pane) => pane.index)
    .sort((first, second) => first - second);
}

// The size a pty is born at. Main spawns every pty and cannot see the window, so the only size it has
// is the last one the pane's terminal reported — a pane is measured in the renderer and says so on
// `pty:resize`, and that is the same message that resizes the live pty, so the record and the pty can
// never be two different numbers.
//
// The fallback is xterm's own starting size, not a guess: a pane that has never reported is a terminal
// nobody has measured yet, and its renderer half is 80x24 too until the first fit. Get this wrong and
// the two disagree from the first byte.
//
// What it costs to skip the record and spawn at the fallback anyway: ship a card into a pane that is
// already on screen at 160 columns, and the agent draws its prompt box half the width of the pane and
// stays there — nothing has changed on the renderer's side, so no resize is ever sent to correct it.
export type PaneSize = {
  cols: number;
  rows: number;
};

export const DEFAULT_PANE_SIZE: PaneSize = { cols: 80, rows: 24 };

export function sizeOfPane(sizes: { sizeOf(id: string): PaneSize | undefined }, id: string): PaneSize {
  return sizes.sizeOf(id) ?? DEFAULT_PANE_SIZE;
}

// Which view a pane is on; the terminal panel lies over any, and lands over the terminals. The editor
// is a view of its own, so landing on it means switching the page to nvim first — otherwise you arrive at a project showing five shells with the
// pane you were sent to nowhere on screen.
export function modeOfPane(index: number): Mode {
  return index === EDITOR_INDEX ? 'nvim' : 'terminals';
}

// Whether showing a pane that does not start with its page has to start it: nvim, or the terminal
// panel's shell. nvim has two ways in, arriving on the nvim screen and the scrollback key, which needs a
// live nvim to hand a file to, and the question belongs here rather than at each of them: with the
// condition left to the callers, the second one wrote its own and got a different one, and the third
// would have copied whichever it read first.
//
// What the different one looked like: quit nvim, press the scrollback key, and it waits fifteen
// seconds for a socket nothing is going to create before telling you nvim did not start. So a pane
// that has exited starts again, which is also what the nvim screen does when you come back to it.
export function startsWhenShown(pane: { started: boolean; exited: boolean }): boolean {
  return !pane.started || pane.exited;
}

// What closing a worker asks first: nothing for one whose shell has exited, since nothing is lost, and
// whether to stop what runs in it otherwise.
export function closeQuestion(label: string, exited: boolean): string | null {
  return exited ? null : `Close ${label}? What runs in it stops.`;
}

// The page whose main session the pane is, or null for a worker pane.
export function mainSlotOf(pane: string): number | null {
  const { slot, index } = paneFromId(pane);
  return index === MAIN_INDEX ? slot : null;
}
