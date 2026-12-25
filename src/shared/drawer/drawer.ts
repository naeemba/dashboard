import type { OpenProjects } from '../app/bridge';
import { baseName } from '../app/base-name';
import type { PaneKind } from '../panes/pane-kind';
import type { WorkerChoice } from '../workers/worker-choice';
import type { SessionState } from './session-state';

// What the drawer on a project's page lists, as main sends it: the project's files and the Claude
// conversations the app started for it. Both sides name these, so they live here.

// One Claude conversation the app started, from its own record of it rather than from Claude Code's
// folders: a worker in a card's worktree lands in another folder there and would be missed.
export type SessionRecord = {
  id: string;
  // What the drawer calls it, `dashboard-14` until it is renamed.
  label: string;
  // Where it ran, which is where `claude --resume` has to be typed for the id to be found.
  directory: string;
  card: string | null;
  // What it last ran as, which a resume opens it as again. Absent on a row from before it was recorded
  // and on a main's conversation: a resume of one opens as pane run's default.
  kind?: PaneKind;
  // The model, effort and mode a worker was started with, which a resume starts it on again. Absent
  // for one started on the defaults.
  choice?: WorkerChoice;
  startedAt: number;
  lastUsedAt: number;
  // When it was taken off the Sessions list into Memory. It stays there until a use after this brings
  // it back, a resume from its Memory entry among them.
  removedAt?: number;
  // What its last report said, which its Memory entry shows; absent until a worker ends a turn on one.
  report?: SessionReport;
};

// A worker's last report, cut down to what a Memory entry shows: its outcome line, the pull request it
// names, a URL or `#12`, and whether it came from an `Outcome:` line, which a later reply without one
// never replaces.
export type SessionReport = { outcome: string; pullRequest?: string; fromOutcome?: boolean };

// The newest few, and whether there are older ones for the Load more row to fetch, as the index keeps
// them; the drawer is sent each with how it stands now, which only main can see (session-state.ts).
export type SessionPage = { rows: SessionRecord[]; more: boolean };
export type ListedSession = SessionRecord & { state: SessionState };
export type SessionList = { rows: ListedSession[]; more: boolean };
export const NO_SESSIONS: SessionList = { rows: [], more: false };

// How many rows the drawer asks for at first, and how many more each Load more adds.
export const SESSION_PAGE_SIZE = 50;

// The drawer's tools, in the order its rail shows them, Explorer on top, each with the key that shows
// its panel (drawer-actions.ts makes the key rows). The first is the one the drawer key shows before
// any other was chosen. A new tool is a row here, and its look in TOOL_LOOKS and what it lists in
// drawer-view.ts.
export const DRAWER_TOOLS = [
  { id: 'explorer', label: 'Explorer', key: 'Ctrl+Shift+F' },
  { id: 'sessions', label: 'Sessions', key: 'Ctrl+Shift+S' },
  { id: 'memory', label: 'Memory', key: 'Ctrl+Shift+M' },
] as const;
export type DrawerToolId = (typeof DRAWER_TOOLS)[number]['id'];

const LANGUAGE_NAMES: Record<string, string> = { md: 'markdown', yml: 'yaml' };

// What the viewer draws a text file as, by its name: `markdown` rendered, `yaml` and `json` foldable,
// anything else highlighted as the language its extension names to highlight.js, or with none its
// whole name, so a Makefile still reads as one. A name highlight.js does not know is
// drawn as plain text.
export function fileLanguage(file: string): string {
  const name = baseName(file).toLowerCase();
  const language = /\.([^.]+)$/.exec(name)?.[1] ?? name;
  return LANGUAGE_NAMES[language] ?? language;
}

// A file the Explorer or quick open lists: where it is, and the path the row prints, from the project's
// folder or, on the manager's page, from the home folder. `folder` marks a folder the tree lists before
// anything in it is read; `ignored` one git ignores, which the tree dims, or leaves out with
// explorer.showIgnored off (drawer-decision-11).
export type FileEntry = { path: string; name: string; folder?: true; ignored?: true };

// What quick open's list says with no row: no file git sees, or none for the query.
export const FILE_LIST_EMPTY = { empty: 'No files git sees here', unmatched: 'No file matches' };

// What the viewer shows of a file: its text, with a markdown file's images carried inline as data
// URLs by the address the file gives each; an image as a data URL; a PDF's bytes in base64; or why it
// cannot be shown, binary or too large.
export type ViewerReply =
  | { text: string; images: Record<string, string> }
  | { image: string }
  | { pdf: string }
  | { unshown: string };

// A refusal answered as a value (errors-rule-2); null is the thing having happened.
export type DrawerReply = { refused: string } | null;

// A resume: the new worker's number and the list that has it on, so the screen can put the keyboard in
// it, or the refusal.
export type ResumeReply = { index: number; open: OpenProjects } | { refused: string };
