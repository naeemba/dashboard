import { completion, tabFill, type CommandRow } from '../../shared/chat/chat-commands';
import { recall, stashDraft, stashedText } from '../../shared/chat/chat-history';
import { isModified } from '../keys/shortcuts';
import { caretOnEdgeRow } from './chat-box-rows';
import { fileRows, mentionAt, pickMention } from './chat-mentions';
import { createCommandMenu, type MenuRow } from './chat-menu-view';

// The message box of a session screen: what is typed, the list of commands or files over it, and the
// prompts sent before, which Up and Down walk. It knows no agent. The box reads Enter and Backspace for
// itself, Up and Down for the prompts sent before, and, while the list is open over it, Up, Down, Tab and
// Enter for that; the keys it answers through the window's lookup arrive by the screen's runCommand.

export type PromptBoxOptions = {
  // The commands the list shows for a slash, asked for the first time one is typed.
  commands(): Promise<CommandRow[]>;
  // The commands the screen answers itself, the list's own when left out.
  screenCommands?: () => CommandRow[];
  // The project's files for the @ list.
  files(): Promise<string[]>;
  // The prompts Up and Down walk, oldest first.
  sent(): string[];
  // Up in the empty box: takes back the last message still waiting. False when there is none.
  withdraw(): boolean;
  send(): void;
  // Backspace in the empty box.
  dropAttachment(): void;
};

// Told what becomes of the text in a box.
export type BoxWatcher = {
  // The box is about to be emptied of this: sent, put away, or run as a command.
  emptied(text: string): void;
  // This went out as a message; `taken` says whether it reached the agent, or is back in the box.
  left(text: string, taken: Promise<boolean>): void;
  // A message the agent had not read yet is in the box again.
  back(text: string): void;
};

// The box as something else writes in it: a diff's comments (send-comments.ts).
export type WrittenBox = {
  // The person's own text: the draft, while a prompt sent before is shown over it.
  text(): string;
  // That text changed from outside, which the keyboard need not be in.
  edit(change: (text: string) => string): void;
  // Sends that text, as Enter does.
  submit(): void;
  watch(watcher: BoxWatcher): void;
};

export type PromptBox = WrittenBox & {
  element: HTMLTextAreaElement;
  menu: HTMLElement;
  menuOpen(): boolean;
  closeMenu(): void;
  // The commands as the session now lists them.
  setCommands(rows: CommandRow[]): void;
  // Emptied, for a prompt that goes out or a draft put away. `sent` is what went, which is a draft no more.
  empty(sent?: string): void;
  // After a prompt went out: a list that never arrived is asked for again.
  askAgain(): void;
  // The message went out, or was taken back, for whoever watches.
  left: BoxWatcher['left'];
  back: BoxWatcher['back'];
  // The box written out for nvim, and what was saved there put in, with what was changed from outside meanwhile.
  opened(): void;
  take(text: string): void;
  // Tab: the picked row of the open list, else the suggestion, into an empty box.
  accept(suggestion: string | null): void;
  stash(): void;
  forgetRecalled(): void;
};

export function createPromptBox(options: PromptBoxOptions): PromptBox {
  const prompt = document.createElement('textarea');
  prompt.className = 'chat-prompt';
  prompt.rows = 3;
  prompt.dir = 'auto';
  const menu = createCommandMenu();
  // The session's slash commands; null until they arrive.
  let commands: CommandRow[] | null = null;
  let commandsAsked = false;
  // The project's files for the @ list, and the @ they were asked for.
  let files: string[] = [];
  let filesFor: number | null = null;
  // Which sent prompt Up has brought back, what was in the box before it did, and the stash key's drafts.
  let recalled: number | null = null;
  let draft = '';
  let stashed: string[] = [];
  const watchers: BoxWatcher[] = [];
  // The changes made from outside since the box was last written out or emptied.
  let changes: ((text: string) => string)[] = [];

  const text = (): string => (recalled === null ? prompt.value : draft);
  // The person's own text on view again, in place of a prompt sent before.
  function toDraft(): void {
    prompt.value = text();
    recalled = null;
  }

  const closeMenu = (): void => menu.update('', []);

  // The list follows what is typed. The first slash asks main for the session's commands, which
  // starts the session; until they arrive the list holds the screen's own. One ask that fails is not
  // made again on every keystroke: the session that failed to start has said why, and the next
  // prompt sent tries again.
  function updateMenu(): void {
    if (prompt.value.startsWith('/') && !commandsAsked) {
      commandsAsked = true;
      options.commands().then((list) => {
        commands = list;
        updateMenu();
      }, () => undefined);
    }
    // Each new @ asks for the files again, so one made since the last is in the list.
    const mention = mentionAt(prompt.value, prompt.selectionStart);
    if (mention && mention.start !== filesFor) {
      options.files().then((list) => {
        files = list;
        updateMenu();
      }, () => undefined);
    }
    filesFor = mention?.start ?? null;
    menu.update(prompt.value, commands ?? [], mention ? fileRows(files, mention.query) : undefined, options.screenCommands?.());
  }

  function empty(): void {
    for (const watcher of watchers) watcher.emptied(text());
    changes = [];
    prompt.value = '';
    recalled = null;
    closeMenu();
  }

  function complete(row: MenuRow, enter: boolean): void {
    if (typeof row === 'string') {
      const picked = pickMention(prompt.value, prompt.selectionStart, row);
      prompt.value = picked.text;
      prompt.setSelectionRange(picked.caret, picked.caret);
      updateMenu();
      prompt.focus();
      return;
    }
    const { text, runs } = completion(row, enter);
    prompt.value = text;
    if (runs) options.send();
    else updateMenu();
    prompt.focus();
  }
  menu.onClick((row) => complete(row, true));

  function walkHistory(direction: -1 | 1): boolean {
    if (prompt.selectionStart !== prompt.selectionEnd || !caretOnEdgeRow(prompt, direction)) return false;
    const walked = [...options.sent(), ...stashed];
    const moved = recall(walked.length, recalled, direction);
    if (!moved) return false;
    if (recalled === null) draft = prompt.value;
    recalled = moved.at;
    prompt.value = recalled === null ? draft : walked[recalled];
    // Not opened for a recalled command, so the next Up keeps walking the history.
    closeMenu();
    return true;
  }

  prompt.addEventListener('input', () => {
    recalled = null;
    updateMenu();
  });
  // The @ list follows the caret, so moving it without typing redraws the list too: a
  // click, or any key that moved the caret (macOS Ctrl+A, E and F included). A recalled
  // prompt stays closed until it is edited, so the next Up keeps walking the history.
  let caretAtKeydown: number | null = null;
  prompt.addEventListener('click', () => {
    if (recalled === null) updateMenu();
  });
  prompt.addEventListener('keydown', () => {
    caretAtKeydown = prompt.selectionStart;
  });
  prompt.addEventListener('keyup', () => {
    if (recalled === null && prompt.selectionStart !== caretAtKeydown) updateMenu();
  });

  prompt.addEventListener('keydown', (event) => {
    if (isModified(event)) return;
    const arrow = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
    const menuOpen = menu.open();
    if (menuOpen && arrow !== 0) {
      event.preventDefault();
      menu.move(arrow);
    } else if (menuOpen && (event.key === 'Tab' || event.key === 'Enter')) {
      event.preventDefault();
      const row = menu.picked();
      if (row) complete(row, event.key === 'Enter');
    } else if (arrow !== 0) {
      if ((arrow === -1 && options.withdraw()) || walkHistory(arrow)) event.preventDefault();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      options.send();
    } else if (event.key === 'Backspace' && prompt.value === '') {
      options.dropAttachment();
    }
  });

  return {
    element: prompt,
    menu: menu.element,
    text,
    edit(change) {
      changes.push(change);
      const changed = change(text());
      if (changed === text()) return;
      toDraft();
      prompt.value = changed;
      closeMenu();
      prompt.scrollTop = prompt.scrollHeight;
    },
    submit() {
      toDraft();
      options.send();
    },
    watch(watcher) { watchers.push(watcher); },
    left(sent, taken) { for (const watcher of watchers) watcher.left(sent, taken); },
    back(taken) { for (const watcher of watchers) watcher.back(taken); },
    opened() { changes = []; },
    take(saved) {
      prompt.value = changes.reduce((now, change) => change(now), saved);
      changes = [];
      prompt.dispatchEvent(new Event('input'));
    },
    menuOpen: menu.open,
    closeMenu,
    setCommands(rows) { commands = rows; },
    empty(sent) {
      if (sent !== undefined) stashed = stashed.filter((each) => each !== sent);
      empty();
    },
    askAgain() { if (commands === null) commandsAsked = false; },
    // The window's lookup takes Tab before the box does, so the command list's Tab arrives here too;
    // the box's own Tab branch is for when this key is bound elsewhere. Only the box itself takes the
    // suggestion, not a question's answer box that has the keyboard.
    accept(suggestion) {
      const fill = tabFill(menu.open() ? menu.picked() : null, prompt.value, suggestion);
      if (fill?.kind === 'command') return complete(fill.row, false);
      if (!fill || document.activeElement !== prompt) return;
      prompt.value = fill.text;
      prompt.dispatchEvent(new Event('input'));
    },
    stash() {
      stashed = stashDraft(stashed, stashedText(prompt.value, draft, recalled));
      empty();
    },
    forgetRecalled() {
      recalled = null;
      draft = '';
    },
  };
}
