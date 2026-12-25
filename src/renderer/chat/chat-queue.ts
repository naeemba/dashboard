import type { ChatContent } from '../../shared/app/bridge';
import type { ChatImage, QueuedPrompt } from '../../shared/chat/chat-transcript';
import { isDoneReport } from '../../shared/workers/done-report';
import { isHeldNotices } from '../../shared/chat/held-notices';
import { MAYBE_REPEATED, sessionMessage, sessionMessageTitle } from '../../shared/chat/session-message';
import { jobResult, resultTitle } from '../../shared/jobs/job-result';

// What a queued prompt is drawn as and what withdrawing it puts back: its text, and its images for
// the row of thumbnails over the box.
export function promptParts(content: ChatContent): { text: string; images: ChatImage[] } {
  return {
    // The app's held notices riding on it (held-notices.ts), and its mark on a message that may be a
    // repeat, are nobody's words: never put back in the box.
    text: content.flatMap((block) => (block.type === 'text' && !isHeldNotices(block.text) && block.text !== MAYBE_REPEATED ? [block.text] : [])).join('\n'),
    images: content.flatMap((block) => (block.type === 'image' ? [{ mediaType: block.source.media_type, data: block.source.data }] : [])),
  };
}

// What the queue strip draws of a queued prompt's text: a job's result as its one-line title, the one
// the conversation gives it, rather than the whole notice; another session's message without the app's
// words to its reader; anything else as it is.
export function queuedText(text: string): string {
  const message = sessionMessage(text);
  if (message !== null) return `${sessionMessageTitle(message.sender)}: ${message.said}`;
  const result = jobResult(text);
  return result === null ? text : resultTitle(result);
}

// Up in an empty box takes the last queued prompt back, as Claude Code's does; the box must be empty
// so a draft is never overwritten, and with nothing queued Up walks the history as before. The app's
// notice that a worker stopped, a job's result, or another session's message, is skipped: you never typed it, and taking it back means
// the session never hears.
export function withdrawable(queued: QueuedPrompt[], box: string, attached: number): QueuedPrompt | null {
  if (box !== '' || attached !== 0) return null;
  return queued.findLast((each) => {
    const text = promptParts(each.content).text;
    return !isDoneReport(text) && jobResult(text) === null && sessionMessage(text) === null;
  }) ?? null;
}
