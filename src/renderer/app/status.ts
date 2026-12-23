import { EDITOR_INDEX, branchOfPane, paneLabel } from '../../shared/panes/terminals';
import { paneTokens } from '../../shared/usage/usage';
import { memoryText, type PaneMemory } from '../../shared/processes/scope-memory';
import type { Mode } from '../../shared/keys/modes';

// What the right-hand end of the status bar says: which view you are on, and for terminals which pane
// has the keyboard and which checkout that pane is looking at.
//
// Out of renderer.ts because it is a decision with branches in it rather than wiring, and because a
// pane on a worktree is exactly the case where the wrong answer costs something: five panes all
// reading "terminal 3" with two of them in worktrees is how a command lands in the wrong checkout.
//
// Every field is a value already resolved by the caller — module state such as settings and the
// current board never comes in as itself, so every branch below is reachable from plain values in a
// test.
export type StatusPage = {
  mode: Mode;
  focused: number;
  paneCount: number;
  boardLabel: string;
  // The browser's tab on screen, by its title, or `no tab`.
  browserLabel: string;
  // The Files view's tab in front, by its path in the project, or `no file`.
  filesLabel: string;
  hasProjects: boolean;
  managerStatusLabel: string;
  commandStatusLabel: string;
  pickerBinding: string;
  pickerDescription: string;
  worktrees: readonly { worktreePath: string; branch: string }[];
  // Where the focused pane's shell is, which is what says whether it is in a worktree. The pane
  // number is not enough: two panes can be in one checkout and a record names only one of them.
  focusedDirectory: string;
  // What the focused pane calls itself, worked out by paneName, or undefined for a pane nobody and
  // nothing has named. Resolved by the caller like everything else here, because it comes off a live
  // pane and this file never touches one.
  focusedName?: string;
  // The same for the editor, which is the focused pane on the nvim screen and is not in `panes`. Its
  // own field rather than folded into the one above, because the two screens read different panes and
  // the caller knows which is which without being told the mode twice.
  editorName?: string;
  // What the agent in the focused pane has cost so far, or nought for a pane running no agent. The
  // right-hand end of the bar is the only thing on a project's screen that names one pane, so it is
  // where the one pane's figure belongs.
  focusedTokens: number;
  // What the focused pane's systemd scopes hold, or undefined for none recorded (shared/processes).
  focusedMemory: PaneMemory | undefined;
};

// The manager is where a launch with nothing saved lands, and with no project open there is nothing on
// screen saying how to open one. Both halves are read fresh on every redraw, so rebinding the key or
// rewording the action rewrites the sentence rather than leaving it naming a key that now does
// something else.
export function managerLabel(
  hasProjects: boolean,
  managerStatusLabel: string,
  pickerBinding: string,
  pickerDescription: string,
): string {
  if (hasProjects) return managerStatusLabel;
  return `${pickerBinding} · ${pickerDescription}`;
}

export function modeLabel(page: StatusPage): string {
  if (page.mode === 'manager') {
    return managerLabel(page.hasProjects, page.managerStatusLabel, page.pickerBinding, page.pickerDescription);
  }
  // nvim names the pane after whatever file it has open, through the same title escape sequence a
  // shell uses, so this goes through paneLabel like every other pane rather than answering a bare
  // 'nvim'. Say it here and not there, and the manager's row reads `board.json · nvim` while the
  // status bar on that very screen says `nvim` — one pane with two answers.
  if (page.mode === 'nvim') return paneLabel(EDITOR_INDEX, undefined, page.editorName);
  if (page.mode === 'board') return `board · ${page.boardLabel}`;
  // One box, no selection in it and no key of its own, so there is nothing on that screen for this
  // end of the bar to follow. Without the branch it would fall through to the pane label below and
  // name a terminal you are not looking at.
  if (page.mode === 'notes') return 'notes';
  if (page.mode === 'browser') return `browser · ${page.browserLabel}`;
  if (page.mode === 'files') return `files · ${page.filesLabel}`;
  // The filter box is the whole of what this screen takes, as the notes box is, so it is named and
  // nothing more rather than falling through to a pane you are not looking at.
  if (page.mode === 'log') return 'log';
  // A list with no box, named for the same reason.
  if (page.mode === 'queues') return 'queues';
  if (page.mode === 'feedback') return 'feedback';
  if (page.mode === 'pages') return 'pages';
  if (page.mode === 'command') return page.commandStatusLabel;
  if (page.paneCount === 0) return '';
  const label = paneLabel(page.focused, branchOfPane(page.worktrees, page.focusedDirectory), page.focusedName);
  // Added rather than folded into paneLabel: that is the one spelling of what a pane is called, and a
  // running total is not part of a name. The manager's rows and the bell's notification both print
  // the label, and neither wants a number that moves every half minute in the middle of it.
  return [label, paneTokens(page.focusedTokens), memoryText(page.focusedMemory)].filter((part) => part !== '').join(' · ');
}

// The mode, then the panes that rang while you were elsewhere. The tab strip only has room for the
// project name, so without the names here you would arrive at a yellow project and have to walk all
// six panes watching for the yellow to go out.
export function terminalStatus(page: StatusPage, waitingPaneNames: readonly string[]): string {
  if (waitingPaneNames.length === 0) return modeLabel(page);
  return `${modeLabel(page)} · ${waitingPaneNames.join(', ')} waiting`;
}
