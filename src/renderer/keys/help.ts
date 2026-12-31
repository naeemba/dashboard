import { type ActionGroup } from '../../shared/keys/actions';
import { LOG_FILE_COUNT, LOG_FILE_LIMIT_SHOWN } from '../../shared/app/log-entry';
import { keycaps } from './keycaps';
import { isSection } from '../../shared/manager/manager-sections';
import { type Mode } from '../../shared/keys/modes';
import { openOverlay } from '../app/overlay';
import { shortcutRows, type Shortcut } from './shortcut-rows';
import { isIdle, isLacked, isModified, type KeyScreen } from './shortcuts';

// The blurb says what the screen is; the shortcuts say how to work it. A key list on its own teaches
// someone the gestures and not the thing they are gestures for.
export type Section = { title: string; blurb: string; shortcuts: Shortcut[] };

export const MODE_NAMES: Record<Mode, string> = {
  terminals: 'Terminals', nvim: 'nvim', board: 'Board', notes: 'Notes', browser: 'Browser', files: 'Files',
  pages: 'Pages', manager: 'Overview', log: 'Log', queues: 'Queues', feedback: 'Feedback', more: 'More',
};

// What each screen and each group is, for the person who has not been told: the things that are not
// visible, such as a shell surviving the page, nvim not running yet, the board having no save key.
// Each stays under BLURB_WORD_LIMIT so the keys start on the dialog's first screen; the full account
// of a screen lives in its feature's docs/<feature>/README.md, under "On screen".
export const BLURB_WORD_LIMIT = 60;

export const BLURBS: Record<Mode | ActionGroup | 'agent' | 'lacking', string> = {
  terminals: 'Main, your chosen agent, left; right, workers named for their task, screens '
    + 'or terminals; + (New on the manager) opens yours. Drag gaps to resize, grips to move. A header\'s dot: yellow '
    + 'working, red waiting on you, green ready; red chimes, the jump key goes there. Panes outlive '
    + 'restarts. Ctrl+C interrupts; off a mac copy and paste have keys.',
  nvim: 'One nvim filling the window, started the first time you press the nvim key here, not at '
    + 'launch, and kept through a restart. Quit it and Enter starts it again. The scrollback key on the terminals screen sends a '
    + 'pane here as a file in a tab of its own: a copy, so editing it changes nothing in the pane.',
  board: 'The kanban in .dashboard/board, saved on every change. Top row: '
    + 'milestone, search, sort, filter, Display. Finished cards show two weeks; '
    + 'searches reach older. Click fields to edit, gears edit columns, + offers examples. Agreed instructions start runs; moving one at work asks. '
    + 'Pull requests move cards where set. Only dragging moves finished ones. Delete cancels open cards, deletes others.',
  notes: 'Two pages for what is not a card: free text in .dashboard/notes.md and handwriting in '
    + '.dashboard/notes-ink.svg, the project\'s own. The switch '
    + 'key turns between them. No save key: written a moment after you stop, read only when you '
    + 'arrive. Draw with mouse, pen or touch; the keys pick tool, colour and width.',
  browser: 'A project\'s or the manager\'s own browser: tabs, kept through a restart, an address bar (files too) with '
    + 'back, forward and reload, and the page, signed in apart from every other. These keys work in the '
    + 'page too; others are the page\'s. Up from the address walks the tabs. An agent\'s tab names '
    + 'its pane; revoke takes it back.',
  files: 'A project\'s files open read only, one tab each, from Explorer, quick open or a file link on the '
    + 'Claude screen, unless Settings picks VS Code. Markdown, images and PDFs are rendered. Tabs and scroll survive a '
    + 'restart. Enter on the Edit row opens nvim or VS Code. A changed file\'s diff is not here: it opens beside the terminals.',
  diff: 'A worker\'s branch against its base, beside the terminals: its files listed, their diffs under them. '
    + 'It follows the focused worker. Click a file to jump to it, a line\'s + to comment, a comment to edit it. '
    + 'Each comment is a chip on its agent\'s message box, or main\'s. Split view is remembered. Drag its left edge.',
  manager: 'No project, shells or nvim. Top line: week against budget, usage limit, held starts; '
    + 'queue key unfolds what waits and why. Needs you: what waits (agents\' questions, red checks, failed jobs, near-cap '
    + 'panes), oldest first; snooze key hides one awhile. Projects, away line; beside, the selected '
    + 'line\'s detail, where the open key walks a project\'s terminals and worktrees.',
  claude: 'A row per turn: what you asked, its work folded, last answer. '
    + 'The view key shows everything. The unfold key opens calls, reports and the live line. Mermaid '
    + 'blocks are drawn as diagrams. Paste keys copy a paste box. A link\'s button picks where it opens. '
    + 'A slash lists commands, @ files. Over main: needs you, to check, running; foldable.',
  agent: 'An agent in the runner, on the screen Claude has. A message sent during a turn may wait for its end: '
    + 'Enter in the empty box sends it now, Up takes it back. A message also starts an agent that '
    + 'is not running. A slash lists commands, @ files. /model goes on with another agent, in a new chat.',
  lacking: 'These keys work on a Claude screen and do nothing here.',
  sections: 'The manager is tabs, named along its top: its terminals first, your pages, then More, which lists the '
    + 'rest. Two of these keys walk them, page by page; from a section under More, back is its list. The '
    + 'refresh key reads the foot\'s date, weather and prices now; the expand key shows each price\'s '
    + 'week, month and year.',
  more: 'The manager\'s other screens, a row each: the overview of what needs you, every board, the '
    + 'queues, the feedback and the log. The arrows walk them and the open key opens one; the key for the '
    + 'tab to the left comes back here from it.',
  modes: 'Main is left of a project\'s view. A view\'s key, '
    + 'or its icon top right, puts the keyboard there, another key moves between the two. Drag the line. The collapse key, or '
    + 'main\'s button up the left edge, hides main, still working; going to main brings it back. '
    + 'On the manager, past the last pane is the next tab.',
  projects: 'First the manager, then projects, dragged to reorder. '
    + 'Shells outlive a quit or crash. The close '
    + 'key takes a project away unless something runs. Terminal panel: a project\'s shell over any view; '
    + 'hidden, it runs. Drawer: a tool\'s '
    + 'icon or key toggles its panel. Explorer shows the checkout or a worktree, its '
    + 'branch\'s changes coloured; Sessions\' Delete sends to Memory.',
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
    + 'In Settings, Enter saves and Escape cancels; kept in ~/.config/dashboard/settings.json. '
    + 'The worktree list asks before losing unsynced board edits. What\'s new lists updates. The updates key '
    + 'checks for a release and can replace terminals. First steps reopens the welcome. Zoom outlives restarts. Escape or a click clears a bar message.',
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
    { keys: 'Enter', action: 'On the Edit row: open the file in nvim or VS Code, as Settings has it; on a fold: fold or unfold it' },
    { keys: 'Left, Right, A', action: 'Fold or unfold the highlighted block, or every one' },
  ],
  browser: [
    { keys: 'Left, Right, Enter', action: 'On the tab row: walk the tabs and the new tab, and go to one' },
    { keys: 'Up, Down', action: 'Between the tab row and the address bar' },
    { keys: 'Escape', action: 'From the tab row or the address bar back to the page' },
    { keys: 'Everything else', action: 'Goes to the web page' },
  ],
  manager: [{ keys: 'A letter, digit or symbol', action: 'Straight to the selected waiting pane' }],
};

// The changes' own keys, on their list or a diff of theirs, matched there (diff-panel-rows.ts, diff-rows.ts).
export const DIFF_SHORTCUTS: Shortcut[] = [
  { keys: 'Tab', action: 'Between the files and their diffs' },
  { keys: 'Up, Down, Enter', action: 'On the files: walk them, and jump to one' },
  { keys: 'Up, Down, N, P', action: 'On a diff: the next line or the one before, or the next change' },
  { keys: 'C, V, Delete', action: 'On a diff: comment on the line, choose a range first, or delete a comment' },
  { keys: 'T', action: 'Split or one column' },
  { keys: 'S', action: 'Send the waiting comments, with what is in the message box, to the branch\'s agent' },
  { keys: 'F, O', action: 'On a diff: open the whole file, or VS Code at the line' },
  { keys: 'Escape', action: 'Back to the pane beside them' },
];

// One group of the action table, each row spelling the whole binding. An action with no key gets no
// row: this dialog answers "what can I press here", and you cannot press an unbound action. The
// settings screen is where every action is listed whether it has a key or not.
// `group` takes a Mode as well, because screenShortcuts asks for the group named after the screen you
// are on and nvim and notes are screens with no group: no action has either, so the list comes back
// empty and their keys are printed from UNBOUND_SHORTCUTS instead.
function groupShortcuts(group: ActionGroup | Mode, screen: KeyScreen, isMac: boolean, lacked = false): Shortcut[] {
  return shortcutRows({
    wants: (entry) => entry.group === group && isLacked(entry, screen) === lacked && !isIdle(entry, screen),
    label: (entry) => screen.keys[entry.name] ?? null,
    screen,
    isMac,
  });
}

// The group named after the screen, then whatever that screen takes without a binding. nvim and notes
// have no group at all, so their lists are only the second half.
// The manager's screens get one more, and only there: `onManagerPage` is the same question
// `hears` asks before firing a manager-page action, asked here so the dialog never lists a key that
// question would refuse. A project's own board and browser are `isSection(mode)` too, and must
// not get these rows.
function screenShortcuts(screen: KeyScreen, isMac: boolean): Shortcut[] {
  const { mode, onManagerPage } = screen;
  return [
    ...groupShortcuts(mode, screen, isMac),
    ...(onManagerPage && isSection(mode) ? groupShortcuts('sections', screen, isMac) : []),
    ...UNBOUND_SHORTCUTS[mode] ?? [],
  ];
}

// The screen you are on comes first: it is what you pressed the help key to ask about. The keys that
// answer from everywhere follow, since they are the ones you already half know. With the keyboard in main
// beside another view that screen is main, and the view, whose keys are not heard then, comes after it.
export function helpSections(screen: KeyScreen, isMac: boolean): Section[] {
  const { mode } = screen;
  const first: Section = {
    title: MODE_NAMES[mode],
    blurb: BLURBS[mode],
    shortcuts: screenShortcuts(screen, isMac),
  };
  const isBesideView = screen.mainFocused && mode !== 'terminals';
  // Main and a worker are Claude screens, whose keys answer while one has the keyboard. The terminals keys
  // main answers are listed with the terminals, or here when another view is beside it.
  const claude: Section = {
    title: 'Claude', blurb: BLURBS.claude,
    shortcuts: [
      ...groupShortcuts('claude', screen, isMac),
      ...(isBesideView ? groupShortcuts('terminals', screen, isMac) : []),
    ],
  };
  // An agent of the runner's has the same screen without what the agent does not offer, which is listed
  // apart: its keys do nothing here.
  const agent: Section[] = [
    { ...claude, title: 'Agent', blurb: BLURBS.agent },
    { title: 'This agent does not offer', blurb: BLURBS.lacking, shortcuts: groupShortcuts('claude', screen, isMac, true) },
  ];
  const main: Section[] = mode !== 'terminals' && !isBesideView ? [] : screen.agentLacks === null ? [claude] : agent;
  const changes: Section[] = mode !== 'terminals' || screen.onManagerPage ? [] : [
    { title: 'Changes', blurb: BLURBS.diff, shortcuts: [...groupShortcuts('diff', screen, isMac), ...DIFF_SHORTCUTS] },
  ];
  const rest: readonly ('modes' | 'projects' | 'app')[] = ['modes', 'projects', 'app'];
  return [...(isBesideView ? [...main, first] : [first, ...changes, ...main]), ...rest.map((group) => ({
    title: { modes: 'Modes', projects: 'Projects', app: 'Dashboard' }[group],
    blurb: BLURBS[group],
    shortcuts: groupShortcuts(group, screen, isMac),
  }))];
}

// Read-only, so there is nothing to walk over: Escape or Enter closes it and the arrows scroll a list
// too long for the dialog.
export function openHelp(screen: KeyScreen, isMac: boolean): Promise<void> {
  return new Promise<void>((resolve) => {
    function close(): void {
      remove();
      resolve();
    }

    const helpKey = screen.keys.help ?? 'nothing — the help key is unbound';
    const { dialog, remove } = openOverlay('help', close, {
      size: 'medium', title: ['keyboard', 'Keyboard shortcuts'], keys: `${helpKey} opens this. Escape or Enter closes it.`,
    });

    for (const section of helpSections(screen, isMac)) {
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
