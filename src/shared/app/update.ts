import { formatSize } from '../ship/git-worktrees';

// The in-app update, as both sides see it (docs/updates). Main reads the newest release off GitHub
// (src/main/update/release.ts) and moves through these states with the update actions
// (src/main/actions/update/); the screen draws the notice and the dialog from the state alone.

export type ReleaseAsset = { name: string; size: number; url: string };
// `version` is bare semver, no `v`. `notes` are the release body's What's new lines, `url` its page.
export type Release = { version: string; notes: string[]; url: string; assets: ReleaseAsset[] };

// Bytes on disk, of the size GitHub lists.
export type DownloadProgress = { received: number; total: number };

// `failure` is the last download or swap that failed, said on the dialog until the next try.
export type UpdateState =
  | { kind: 'none' }
  | { kind: 'available'; release: Release; failure?: string }
  // `progress` from the start of the download, before GitHub answers; never on Windows, where Squirrel does not say.
  | { kind: 'downloading'; release: Release; progress?: DownloadProgress }
  | { kind: 'staged'; release: Release; failure?: string };

// What the window is shown: the release's state, and whether the terminals run on another version than
// this app, kept for the shells the pane host held at launch (panes-decision-3). Another, not older: a
// development build shares the installed app's pane host.
export type UpdateView = UpdateState & { olderTerminals?: boolean };

export type UpdateRow = 'update' | 'restart' | 'whats-new' | 'terminals';

export const UPDATE_ROW_LABELS: Record<UpdateRow, string> = {
  update: 'Update', restart: 'Restart to update', 'whats-new': "What's new",
  terminals: 'Replace the terminals on another version (ends every terminal and running job)',
};

// What the dialog says on the first Enter on the terminals row, which the second Enter does: one
// Enter by habit on a dialog opened to look for a release must not end every terminal.
export const TERMINALS_CONFIRM = 'Enter again to end every terminal and running job and start them on this version';

// Whether Enter on `row` only asks, given what the dialog says now: the terminals row asks unless its
// question is still on the dialog, which a check's answer or a move off the row replaces.
export function enterAsks(row: UpdateRow, said: string): boolean {
  return row === 'terminals' && said !== TERMINALS_CONFIRM;
}

// The rows the dialog walks: what can be done from here, and the notes once there is a release.
export function updateRows(view: UpdateView): UpdateRow[] {
  const terminals: UpdateRow[] = view.olderTerminals === true ? ['terminals'] : [];
  return [...releaseRows(view), ...terminals];
}

function releaseRows(state: UpdateState): UpdateRow[] {
  switch (state.kind) {
    case 'available': return ['update', 'whats-new'];
    case 'downloading': return ['whats-new'];
    case 'staged': return ['restart', 'whats-new'];
    case 'none': return [];
  }
}

// The dialog's title. `running` is the build stamp; only its version is said. `newest` is the check
// having answered that nothing is newer: before it answers, or when it refused one, only the running
// version is named.
export function updateTitle(state: UpdateState, running: string, newest: boolean): string {
  switch (state.kind) {
    case 'available': return `Dashboard v${state.release.version} is out`;
    case 'downloading': return `Downloading Dashboard v${state.release.version}…`;
    case 'staged': return `Dashboard v${state.release.version} is ready`;
    case 'none': return `Dashboard v${running.split('+')[0]}${newest ? ' is the newest release' : ''}`;
  }
}

// The dialog's footer, its lines joined, each ended with a full stop unless it already has an ending.
export function updateFooter(lines: string[]): string {
  return lines.filter((line) => line !== '').map((line) => (/[.…!?]$/.test(line) ? line : `${line}.`)).join(' ');
}

export function progressText({ received, total }: DownloadProgress): string {
  return `${formatSize(received)} of ${formatSize(total)}`;
}

// Whether a change is only the download moving on: the status bar's line changes, and the dialog, which
// does not show it, is not redrawn under a click.
export function onlyProgress(before: UpdateView, after: UpdateView): boolean {
  return before.kind === 'downloading' && after.kind === 'downloading' && before.olderTerminals === after.olderTerminals;
}

// What the status bar says, unasked, once there is something to do or to wait for; empty clears it.
// `key` is the binding that opens the dialog, as the help dialog spells it.
export function updateNotice(view: UpdateView, key: string): string {
  if (view.kind === 'available') return `Dashboard v${view.release.version} is out · ${key} to update`;
  if (view.kind === 'downloading') {
    const line = `Downloading Dashboard v${view.release.version}…`;
    return view.progress ? `${line} ${progressText(view.progress)} · quitting pauses it` : `${line} · quitting now stops it`;
  }
  if (view.kind === 'staged') return `Dashboard v${view.release.version} is ready · ${key} to restart into it`;
  if (view.olderTerminals === true) return `Terminals run on another version, and new ones may fail · ${key} to replace them`;
  return '';
}

// Whether that line is held: a click or Escape on the bar leaves it, and only the next state clears it.
// The download's line says work is under way, not a nag; the Escape that closes the dialog after Update
// would blank the bar for the whole download.
export function updateNoticeHeld(view: UpdateView): boolean {
  return view.kind === 'downloading';
}
