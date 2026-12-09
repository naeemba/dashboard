import { renderMarkdown } from './chat-markdown';
import type { ChatEntry } from '../../shared/chat/chat-transcript';

// A message of Claude's copied whole, from the markdown it wrote, never the drawn page, which carries
// the screen's pane links and copy buttons (chat-decision-20). Rich text is its HTML, which pastes
// formatted into Jira, with the markdown as the plain-text fallback; markdown pastes as written into
// Notion and Slack.

export type ReplyCopy = 'copy-rich' | 'copy-markdown';

// What goes on the clipboard, by type.
export function replyClipboard(text: string, as: ReplyCopy): Record<string, string> {
  return as === 'copy-markdown' ? { 'text/plain': text } : { 'text/html': renderMarkdown(text), 'text/plain': text };
}

// What the copy keys copy: the selected entry when it is a message of Claude's, the last of Claude's
// messages when nothing is selected, and nothing when the selection is anything else.
export function replyToCopy(entries: readonly ChatEntry[], selected: number | null): string | null {
  const chosen = selected === null ? entries.findLast((entry) => entry.kind === 'text') : entries[selected];
  return chosen?.kind === 'text' ? chosen.text : null;
}

export function copyReplyAs(text: string, as: ReplyCopy): Promise<void> {
  const types = Object.entries(replyClipboard(text, as)).map(([type, data]) => [type, new Blob([data], { type })]);
  return navigator.clipboard.write([new ClipboardItem(Object.fromEntries(types) as Record<string, Blob>)]);
}
