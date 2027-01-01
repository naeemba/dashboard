import { flagOf } from '../command/flags';

// The `message` command's words (docs/messages), read by the command itself and sent on the session
// socket as [MESSAGE_REQUEST, the session's name, the text]. Who sends it is the request's own pane.
// [MESSAGE_REQUEST] alone asks for the usage, for a sandbox that hides the settings it names.
export const MESSAGE_REQUEST = 'message-request';

export const OUTSIDE_PANE = 'message send runs only in a session the app opened, which is who the message is from';

export const messageUsage = (exchangeLimit: number): string => `dashboard message — what one session says to another, in this project or any other

  message send <session> "<text>"   give the session the text as its next prompt, from this session

<session> is the name a session goes by: main-<project> for a project's main, <project>-terminal-3 for
the worker in terminal 3. It is given the message at once, into its running turn or after it, and told
who it is from: the app reads that off the session that sends, so the text need not say it. One for the
main of a project that is closed waits until the project opens. A message is written down before it is
given, so a restart of the app loses none.

${exchangeLimit === 0 ? 'Two sessions may send each other any number of messages: the person set no limit.'
    : `At ${exchangeLimit} messages between two sessions with no word from the person and no finished task in between,
the next is refused and the person is told.`}`;

// The words after `message send`.
export function parseMessageCommand(words: readonly string[]): { ok: true; to: string; text: string } | { ok: false; message: string } {
  const [to, ...rest] = words;
  // A flag before the text is a guess at one, `--from` above all: the sender is never the caller's to say.
  if (to === undefined || flagOf(to) !== null || (rest.length > 1 && flagOf(rest[0]) !== null)) return { ok: false, message: 'message send takes no flags: message send <session> "<text>"' };
  const text = rest.join(' ').trim();
  return text === '' ? { ok: false, message: 'message send takes a session and a text: message send <session> "<text>"' } : { ok: true, to, text };
}
