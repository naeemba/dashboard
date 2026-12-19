import type { OpenProjects } from '../app/bridge';
import type { PaneKind } from '../panes/pane-kind';
import type { WorkerChoice } from '../workers/worker-choice';

// What the drawer on a project's page lists, as main sends it: the project's docs and the Claude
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
};

// The newest few, and whether there are older ones for the Load more row to fetch.
export type SessionList = { rows: SessionRecord[]; more: boolean };

// How many rows the drawer asks for at first, and how many more each Load more adds.
export const SESSION_PAGE_SIZE = 50;

// The files the drawer lists and the viewer reads, by extension: markdown it renders, YAML and JSON it
// shows formatted and foldable. Main refuses a read of anything else, and the viewer picks how to draw
// a file from the same answer, so the two cannot disagree on what a doc is.
export type DocKind = 'markdown' | 'yaml' | 'json';
// The kinds the data viewer draws, highlighted and foldable.
export type DataKind = Exclude<DocKind, 'markdown'>;
const DOC_KINDS: Record<string, DocKind> = { '.md': 'markdown', '.yaml': 'yaml', '.yml': 'yaml', '.json': 'json' };
// Each kind as a sentence names it, so a refusal lists the kinds docKind reads rather than a copy.
export const DOC_KIND_NAMES: Record<DocKind, string> = { markdown: 'markdown', yaml: 'YAML', json: 'JSON' };

export function docKind(file: string): DocKind | null {
  const extension = /\.[^./\\]+$/.exec(file.toLowerCase())?.[0];
  return extension === undefined ? null : DOC_KINDS[extension] ?? null;
}

// A doc file the drawer lists: where it is, and the path the row prints, under the project's docs/
// or, on the manager's page, under the home folder. `folder` marks a folder the manager's tree lists
// before anything in it is read; a project's folders are read off its docs' paths.
export type FileEntry = { path: string; name: string; folder?: true };

// A doc's text for the viewer with its images carried inline as data URLs, by the address the doc
// gives each, or why it was not read (errors-rule-2).
export type ViewerReply = { text: string; images: Record<string, string> } | { refused: string };

// A refusal answered as a value (errors-rule-2); null is the thing having happened.
export type DrawerReply = { refused: string } | null;

// A resume: the new worker's number and the list that has it on, so the screen can put the keyboard in
// it, or the refusal.
export type ResumeReply = { index: number; open: OpenProjects } | { refused: string };
