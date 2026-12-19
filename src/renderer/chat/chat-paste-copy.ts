import { renderMarkdown } from './chat-markdown';
import type { TextDirection } from '../../shared/chat/chat-paste';
import type { ChatCommand } from '../../shared/keys/actions';

// A paste box copied from the markdown Claude wrote in it, never the drawn page, which carries the
// screen's pane links and copy buttons (chat-decision-20). Rich text is its HTML, which pastes
// formatted into Jira, with the markdown as the plain-text fallback; markdown pastes as written into
// Notion and Slack. An rtl box's HTML names its direction on each top-level block,
// which the blocks inside inherit, so it pastes right to left into Google Docs, Notion and Jira
// (chat-decision-21).

// Named by the paste key that copies it that way.
export type PasteCopy = Extract<ChatCommand, 'copy-rich' | 'copy-markdown'>;

// What goes on the clipboard, by type.
export function pasteClipboard(source: string, as: PasteCopy, direction: TextDirection = 'auto'): Record<string, string> {
  return as === 'copy-markdown'
    ? { 'text/plain': source }
    : { 'text/html': renderMarkdown(source, {}, direction), 'text/plain': source };
}

export function copyPaste(source: string, as: PasteCopy, direction: TextDirection): Promise<void> {
  return navigator.clipboard.write([new ClipboardItem(pasteClipboard(source, as, direction))]);
}
