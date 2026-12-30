import type { ChatCommand } from '../../shared/keys/actions';
import type { createChipStrip } from '../drawer/comment-chip-strip';
import type { createAttachments } from './chat-attachments';
import { showPromptHistory } from './chat-history-view';
import type { createLogView } from './chat-log-view';
import type { createPromptEditor } from './chat-prompt-editor';
import type { createPromptBox } from './chat-prompt-view';
import type { ChatViewOptions } from './chat-view';

// The keys a session's screen answers the same way whatever session it draws: those of its log and its box.

type BoxScreen = {
  log: Pick<ReturnType<typeof createLogView>, 'runCommand'>;
  box: ReturnType<typeof createPromptBox>;
  attachments: ReturnType<typeof createAttachments>;
  chips: Pick<ReturnType<typeof createChipStrip>, 'select' | 'selecting'>;
  editor: ReturnType<typeof createPromptEditor>;
  notices: Pick<ChatViewOptions, 'onError' | 'onNotice'>;
  suggestion: string | null;
  focus(): void;
  // The keyboard is in a part of the screen that Escape only leaves.
  isAside(): boolean;
  interrupt(): void;
  // The prompts of the project's earlier sessions, and this one's own, whole once those are in.
  earlier(): Promise<string[][]>;
  own(): string[];
};

// True when the key was one of them.
export function runBoxCommand(command: ChatCommand, screen: BoxScreen): boolean {
  const { log, box, attachments, chips, focus } = screen;
  if (log.runCommand(command, attachments.element)) return true;
  switch (command) {
    // Escape leaves a selected thumbnail first, then closes an open command list, as in Claude Code.
    case 'interrupt':
      if (attachments.selecting() || chips.selecting() || screen.isAside()) focus();
      else if (box.menuOpen()) box.closeMenu();
      else screen.interrupt();
      return true;
    case 'attachments':
      // Pressed again it goes on from the images to the comments.
      if (attachments.selecting() ? chips.select() || attachments.select() : attachments.select() || chips.select()) return true;
      screen.notices.onNotice('No image or comment is attached to the prompt.');
      return true;
    case 'suggestion':
      box.accept(screen.suggestion);
      return true;
    case 'editor':
      screen.editor.open();
      return true;
    case 'history':
      showPromptHistory(screen.earlier(), screen.own, box.element, screen.notices, focus);
      return true;
    case 'stash':
      box.stash();
      focus();
      return true;
    default: return false;
  }
}
