import { renderMarkdown } from './chat-markdown';

// A paste box copied from the markdown Claude wrote in it, never the drawn page, which carries the
// screen's pane links and copy buttons (chat-decision-20). Rich text is its HTML, which pastes
// formatted into Jira, with the markdown as the plain-text fallback; markdown pastes as written into
// Notion and Slack.

export type PasteCopy = 'rich' | 'markdown';

// What goes on the clipboard, by type.
export function pasteClipboard(source: string, as: PasteCopy): Record<string, string> {
  return as === 'markdown' ? { 'text/plain': source } : { 'text/html': renderMarkdown(source), 'text/plain': source };
}

export function copyPaste(source: string, as: PasteCopy): Promise<void> {
  return navigator.clipboard.write([new ClipboardItem(pasteClipboard(source, as))]);
}
