import { type ActionGroup } from '../../shared/keys/actions';
import { LOG_FILE_COUNT, LOG_FILE_LIMIT_SHOWN } from '../../shared/app/log-entry';
import { keycaps } from './keycaps';
import { isSection } from '../../shared/manager/manager-sections';
import { type Mode } from '../../shared/keys/modes';
import { openOverlay } from '../app/overlay';
import type { Settings } from '../../shared/settings/settings';
import { shortcutRows, type Shortcut } from './shortcut-rows';
import { isModified } from './shortcuts';

// The blurb says what the screen is; the shortcuts say how to work it. A key list on its own teaches
// someone the gestures and not the thing they are gestures for.
export type Section = { title: string; blurb: string; shortcuts: Shortcut[] };

export const MODE_NAMES: Record<Mode, string> = {
  terminals: 'Terminals', nvim: 'nvim', board: 'Board', notes: 'Notes', browser: 'Browser', files: 'Files',
  pages: 'Pages', manager: 'Overview', command: 'Command', log: 'Log', queues: 'Queues', feedback: 'Feedback',
};

// What each screen and each group is, for the person who has not been told: the things that are not
// visible, such as a shell surviving the page, nvim not running yet, the board having no save key.
// Each stays under BLURB_WORD_LIMIT so the keys start on the dialog's first screen; the full account
// of a screen lives in its feature's docs/<feature>/README.md, under "On screen".
export const BLURB_WORD_LIMIT = 60;

export const BLURBS: Record<Mode | ActionGroup, string> = {
  terminals: 'Main, Claude Code, on the left; worker panes named for their task down the right, screens '
    + 'or terminals; New Claude opens yours. Drag lines to resize, grips to move. Yellow: a worker '
    + 'waits on you; green: done; both chime, named top right; the jump key reaches yellow. Panes outlive '
    + 'restarts. Ctrl+C interrupts; off a mac copy and paste have keys.',
  nvim: 'One nvim filling the window, started the first time you press the nvim key here, not at '
    + 'launch, and kept through a restart. Quit it and Enter starts it again. The scrollback key on the terminals screen sends a '
    + 'pane here as a file in a tab of its own: a copy, so editing it changes nothing in the pane.',
  board: 'The kanban board in .dashboard/board, saved on every change. The top row shows one '
    + 'milestone\'s cards and progress, then search, sort and filter. Done and Cancelled show two weeks; '
    + 'search and filters reach older. Ship hands cards to agents; pull requests move them into Review '
    + 'and Done. Only dragging moves Done. Delete cancels, or deletes in Cancelled and Done.',
  notes: 'Two pages for what is not a card: free text in .dashboard/notes.md and handwriting in '
    + '.dashboard/notes-ink.svg, the project\'s, or for the manager in your home directory. The switch '
    + 'key turns between them. No save key: written a moment after you stop, read only when you '
    + 'arrive. Draw with mouse, pen or touch; the keys pick tool, colour and width.',
  browser: 'A project\'s or the manager\'s own browser: tabs, kept through a restart, an address bar (files too) with '
    + 'back, forward and reload, and the page, signed in apart from every other. These keys work in the '
    + 'page too; others are the page\'s. Up from the address walks the tabs. An agent\'s tab names '
    + 'its pane; revoke takes it back.',
  files: 'A project\'s files open read only, one tab each, from Explorer, quick open or a file link on the '
    + 'Claude screen; a link\'s line is scrolled to. Text highlighted, markdown rendered, images and PDFs shown. Each '
    + 'project keeps its tabs and where each was scrolled through a restart. Enter on the Edit row opens '
    + 'the file in nvim.',
  manager: 'No project, shells or nvim. Top line: week against budget, usage limit, held starts; '
    + 'queue key unfolds what waits and why. Needs you: what waits (red checks, failed jobs, near-cap '
    + 'panes), oldest first; snooze key hides one awhile. Projects, away line; beside, the selected '
    + 'line\'s detail, where the open key walks a project\'s terminals and worktrees.',
  command: 'One command, run in the projects you mark. The open key gives each its own process and shows '
    + 'how it exited and the last line it printed; the other key types it into a free shell in each, '
    + 'where it prints as it goes. The last line is a guess, and the command and its results '
    + 'are gone on restart.',
  claude: 'Claude Code as a page, a row per turn: what you asked, its work folded, the last answer. '
    + 'The view key shows everything. The unfold key opens tool calls, reports, job cards and the live line. Paste keys '
    + 'copy a paste box. A slash lists commands, @ files. The task key enters the task panel; the '
    + 'workers key lists workers.',
  sections: 'The manager is its pages and seven screens under one strip of names; two of these keys walk it, '
    + 'page by page, since the arrows belong to the board and the notes. The refresh key reads the foot\'s '
    + 'date, weather and prices now, not at the next half hour; the expand key shows each price\'s week, '
    + 'month and year.',
  modes: 'A project is shown six ways and remembers the one you left it on. The six are named along '
    + 'the foot of its page, and a click on a name goes there. On the manager the board and notes '
    + 'keys land on its own board and notes sections, and the browser key on its own browser.',
  projects: 'The first tab is the manager; the rest are projects, dragged to reorder. '
    + 'Worker shells outlive a quit or crash in a pane host. The close '
    + 'key takes a project away unless a worker runs. Drawer: a rail of tools, always there; a tool\'s '
    + 'icon or key toggles its panel. Explorer dims ignored files; Sessions\' Delete sends to Memory.',
  log: 'What the app did and what went wrong, newest first. Type to filter: every word must appear, '
    + 'so `error ship` is the ships that failed. An entry opens formatted, or copies as JSON. Kept in dashboard.log in the app\'s data folder, '
    + LOG_FILE_COUNT + ' files of ' + LOG_FILE_LIMIT_SHOWN + '. Never what you type in a pane.',
  queues: 'Every project\'s queued pane starts, each with what it waits on; then '
    + 'the machine\'s jobs grouped running, waiting and the last few finished, each by project and worktree '
    + 'and time; the selected one with its whole command. The open key shows a job\'s log; the '
    + 'withdraw key takes a start out or cancels a job.',
  pages: 'Your pages: Markdoc files in ~/.dashboard/pages, one tab each, General first, drawn again '
    + 'whenever one is written. The arrows walk task items, links and buttons; the activate key ticks an item, '
    + 'writing the file, or opens a link or button. A question on a tick or a button goes to the manager\'s agent, which builds pages: '
    + 'ask it for one.',
  feedback: 'What got in the agents\' way: their feedback and the app\'s refusals and failures, repeats '
    + 'grouped, only new ones until the triage filter walks on. The open key shows an entry whole or its '
    + 'card; the link key ties it to a card, the tick key marks it handled; the filter keys walk triage, '
    + 'level, kind, project.',
  app: 'Hold Ctrl, Cmd or Alt alone to list its keys. '
    + 'Settings live in ~/.config/dashboard/settings.json, applied live. The worktree list asks before losing unsynced board edits. '
    + 'What\'s new lists what an update brought. The updates key checks for a release, and offers to replace terminals on another '
    + 'version. Zoom outlives a restart. Bar messages fade; Escape or a click clears one.',
};

// What a screen does with the keys no binding names, which is why these are written out rather than
// printed from the action table. nvim owns everything the dashboard did not claim, and on the manager
// a typed character is the answer the selected pane is waiting for, every named key there being bound
// already. Both are the answer to "what can I press here", so both are printed under the keys that do
// have names.
export const UNBOUND_SHORTCUTS: Partial<Record<Mode, Shortcut[]>> = {
  nvim: [{ keys: 'Everything else', action: 'Goes straight to nvim' }],
  notes: [{ keys: 'Everything else', action: 'Goes into the notes' }],
  files: [
    { keys: 'Up, Down, Page keys', action: 'Scroll the file, or walk its folds' },
    { keys: 'Enter', action: 'On the Edit row: open the file in nvim; on a fold: fold or unfold it' },
    { keys: 'Left, Right, A', action: 'Fold or unfold the highlighted block, or every one' },
  ],
  browser: [
    { keys: 'Left, Right, Enter', action: 'On the tab row: walk the tabs and the new tab, and go to one' },
    { keys: 'Up, Down', action: 'Between the tab row and the address bar' },
    { keys: 'Escape', action: 'From the tab row or the address bar back to the page' },
    { keys: 'Everything else', action: 'Goes to the web page' },
  ],
  manager: [{ keys: 'A letter, digit or symbol', action: 'Straight to the selected waiting pane' }],
  command: [{ keys: 'Space', action: 'Mark or unmark the project under the selection' }],
};

// One group of the action table, each row spelling the whole binding. An action with no key gets no
// row: this dialog answers "what can I press here", and you cannot press an unbound action. The
// settings screen is where every action is listed whether it has a key or not.
// `group` takes a Mode as well, because screenShortcuts asks for the group named after the screen you
// are on and nvim and notes are screens with no group: no action has either, so the list comes back
// empty and their keys are printed from UNBOUND_SHORTCUTS instead.
function groupShortcuts(
  group: ActionGroup | Mode, mode: Mode, keys: Settings['keys'], isMac: boolean,
): Shortcut[] {
  return shortcutRows({
    wants: (entry) => entry.group === group,
    label: (entry) => keys[entry.name] ?? null,
    mode,
    keys,
    isMac,
  });
}

// The group named after the screen, then whatever that screen takes without a binding. nvim and notes
// have no group at all, so their lists are only the second half.
// The manager's screens get one more, and only there: `onManagerPage` is the same question
// `hears` asks before firing a manager-page action, asked here so the dialog never lists a key that
// question would refuse. A project's own board and its own notes are `isSection(mode)` too, and must
// not get these rows.
function screenShortcuts(
  mode: Mode, onManagerPage: boolean, keys: Settings['keys'], isMac: boolean,
): Shortcut[] {
  return [
    ...groupShortcuts(mode, mode, keys, isMac),
    ...(onManagerPage && isSection(mode) ? groupShortcuts('sections', mode, keys, isMac) : []),
    ...UNBOUND_SHORTCUTS[mode] ?? [],
  ];
}

// The screen you are on comes first: it is what you pressed the help key to ask about. The keys that
// answer from everywhere follow, since they are the ones you already half know.
export function helpSections(
  mode: Mode, onManagerPage: boolean, keys: Settings['keys'], isMac: boolean,
): Section[] {
  const screen: Section = {
    title: MODE_NAMES[mode],
    blurb: BLURBS[mode],
    shortcuts: screenShortcuts(mode, onManagerPage, keys, isMac),
  };
  // Main on a terminals view, a project's or the manager's, is the Claude screen, whose keys answer
  // while it has the keyboard.
  const main: Section[] = mode === 'terminals'
    ? [{ title: 'Claude', blurb: BLURBS.claude, shortcuts: groupShortcuts('claude', mode, keys, isMac) }]
    : [];
  const rest: readonly ('modes' | 'projects' | 'app')[] = ['modes', 'projects', 'app'];
  return [screen, ...main, ...rest.map((group) => ({
    title: { modes: 'Modes', projects: 'Projects', app: 'Dashboard' }[group],
    blurb: BLURBS[group],
    shortcuts: groupShortcuts(group, mode, keys, isMac),
  }))];
}

// Read-only, so there is nothing to walk over: Escape or Enter closes it and the arrows scroll a list
// too long for the dialog.
export function openHelp(
  mode: Mode, onManagerPage: boolean, keys: Settings['keys'], isMac: boolean,
): Promise<void> {
  return new Promise<void>((resolve) => {
    function close(): void {
      remove();
      resolve();
    }

    const helpKey = keys.help ?? 'nothing — the help key is unbound';
    const { dialog, remove } = openOverlay('help', close, {
      size: 'medium', title: ['keyboard', 'Keyboard shortcuts'], keys: `${helpKey} opens this. Escape or Enter closes it.`,
    });

    for (const section of helpSections(mode, onManagerPage, keys, isMac)) {
      const heading = document.createElement('h2');
      heading.textContent = section.title;
      const blurb = document.createElement('p');
      blurb.className = 'help-blurb';
      blurb.textContent = section.blurb;
      const list = document.createElement('ul');
      list.className = 'help-list';
      list.append(...section.shortcuts.map((shortcut) => {
        const row = document.createElement('li');
        const keysSpan = document.createElement('span');
        keysSpan.className = 'help-keys';
        keysSpan.append(keycaps(shortcut.keys));
        const action = document.createElement('span');
        action.className = 'help-action';
        action.textContent = shortcut.action;
        row.append(keysSpan, action);
        return row;
      }));
      dialog.append(heading, blurb, list);
    }

    dialog.focus();

    dialog.addEventListener('keydown', (event) => {
      if (isModified(event)) return;
      if (event.key !== 'Escape' && event.key !== 'Enter') return;
      event.preventDefault();
      close();
    });
  });
}
