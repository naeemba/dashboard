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
  // Reads further back for Up at the oldest of them, true once more is here; null when there is no more.
  earlier?(): Promise<boolean> | null;
  // Up in the empty box: takes back the last message still waiting. False when there is none.
  withdraw(): boolean;
  send(): void;
  // Backspace in the empty box, pressed anew: one held down to clear the box stops there.
  dropAttachment(): void;
};

export type PromptBox = {
  element: HTMLTextAreaElement;
  menu: HTMLElement;
  menuOpen(): boolean;
  // What the Enter key does, for the send button too: takes the open list's picked row, else sends.
  enter(): void;
  closeMenu(): void;
  // That many earlier prompts are now ahead of the ones `sent` gave.
  earlierCame(count: number): void;
  // The commands as the session now lists them.
  setCommands(rows: CommandRow[]): void;
  // Emptied, for a prompt that goes out or a draft put away. `sent` is what went, which is a draft no more.
  empty(sent?: string): void;
  // After a prompt went out: a list that never arrived is asked for again.
  askAgain(): void;
  // Tab: the picked row of the open list, else the suggestion, into an empty box.
  accept(suggestion: string | null): void;
  stash(): void;
  forgetRecalled(): void;
  // The text for a send from outside the box: what Up brought back is put away, and the draft is in it again.
  ownText(): string;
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

  function enter(): void {
    if (!menu.open()) return options.send();
    const row = menu.picked();
    if (row) complete(row, true);
  }

  function walkHistory(direction: -1 | 1): boolean {
    if (prompt.selectionStart !== prompt.selectionEnd || !caretOnEdgeRow(prompt, direction)) return false;
    const walked = [...options.sent(), ...stashed];
    const moved = recall(walked.length, recalled, direction);
    if (!moved) return direction === -1 && walkEarlier();
    if (recalled === null) draft = prompt.value;
    recalled = moved.at;
    prompt.value = recalled === null ? draft : walked[recalled];
    // Not opened for a recalled command, so the next Up keeps walking the history.
    closeMenu();
    return true;
  }

  // Up again once more is read, unless the box has moved on meanwhile.
  function walkEarlier(): boolean {
    const reading = options.earlier?.() ?? null;
    if (reading === null) return false;
    const shown = prompt.value;
    void reading.then((came) => { if (came && prompt.value === shown && document.activeElement === prompt) walkHistory(-1); });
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
    } else if (event.key === 'Enter') {
      event.preventDefault();
      enter();
    } else if (menuOpen && event.key === 'Tab') {
      event.preventDefault();
      const row = menu.picked();
      if (row) complete(row, false);
    } else if (arrow !== 0) {
      if ((arrow === -1 && options.withdraw()) || walkHistory(arrow)) event.preventDefault();
    } else if (event.key === 'Backspace' && prompt.value === '' && !event.repeat) {
      options.dropAttachment();
    }
  });

  return {
    element: prompt,
    menu: menu.element,
    menuOpen: menu.open,
    enter,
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
    earlierCame(count) { if (recalled !== null) recalled += count; },
    forgetRecalled() {
      recalled = null;
      draft = '';
    },
    ownText() {
      prompt.value = stashedText(prompt.value, draft, recalled);
      recalled = null;
      return prompt.value;
    },
  };
}
