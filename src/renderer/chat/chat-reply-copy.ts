import { renderMarkdown } from './chat-markdown';
import type { ChatEntry } from '../../shared/chat/chat-transcript';
import type { ChatCommand } from '../../shared/keys/actions';

// A message of Claude's copied whole, from the markdown it wrote, never the drawn page, which carries
// the screen's pane links and copy buttons (chat-decision-20). Rich text is its HTML, which pastes
// formatted into Jira, with the markdown as the plain-text fallback; markdown pastes as written into
// Notion and Slack.

export type ReplyCopy = Extract<ChatCommand, 'copy-rich' | 'copy-markdown'>;

// What goes on the clipboard, by type.
export function replyClipboard(text: string, as: ReplyCopy): Record<string, string> {
  return as === 'copy-markdown' ? { 'text/plain': text } : { 'text/html': renderMarkdown(text), 'text/plain': text };
}

// What the copy keys copy: the selected entry when it is a message of Claude's, the last of Claude's
// messages when nothing is selected, and a refusal when the selection is anything else.
export function replyToCopy(entries: readonly ChatEntry[], selected: number | null): { text: string } | { refused: string } {
  const chosen = selected === null ? entries.findLast((entry) => entry.kind === 'text') : entries[selected];
  if (chosen?.kind === 'text') return { text: chosen.text };
  return { refused: selected === null ? 'Claude has not replied yet.' : 'Select a message of Claude\'s to copy it whole.' };
}

// What the copy keys say once the message is on the clipboard.
export function copiedNotice(as: ReplyCopy): string {
  return as === 'copy-rich' ? 'Copied Claude\'s message as rich text.' : 'Copied Claude\'s message as markdown.';
}

export function copyReplyAs(text: string, as: ReplyCopy): Promise<void> {
  return navigator.clipboard.write([new ClipboardItem(replyClipboard(text, as))]);
}
