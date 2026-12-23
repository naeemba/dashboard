import { lastPrintableLine } from '../../shared/app/printable-lines';
import { fileEnd } from '../app/file-end';

// How much of the end of a task's output file is read for its last line.
const TAIL_BYTES = 4096;

// A task_notification with `last_line`, the last line its output file holds, which the agents list
// shows for a finished shell command (finishedAfter in chat-agents.ts). The field is the app's own,
// not the session's: the notification names the file but carries none of it, and read here it is
// there for a screen opened later too. Any other message, a file that cannot be read or one with
// nothing printed goes on as it came.
export function withLastLine(message: Record<string, unknown>): Record<string, unknown> {
  if (message.subtype !== 'task_notification' || typeof message.output_file !== 'string') return message;
  const line = lastPrintableLine(fileEnd(message.output_file, TAIL_BYTES));
  return line ? { ...message, last_line: line } : message;
}
