// What one session says to another through the app (docs/messages), and the mark on a message the app
// may be giving a second time. Built and recognised here, so the thread draws the first as another
// session's message and not as something you typed, and Up never puts either in your box.

const OPENING = 'Message from the session ';
const HOW_TO_ANSWER = '. To answer: `node "$DASHBOARD_COMMAND" message send ';
const HOW_TO_ANSWER_END = ' "<text>"`, or the message_send tool. A message that needs no answer gets none.';

// The sender is the app's word, read off the session that sent it: it comes first, before anything the
// text says about itself.
export const sessionMessageText = (sender: string, text: string) => `${OPENING}${sender}${HOW_TO_ANSWER}${sender}${HOW_TO_ANSWER_END}\n\n${text}`;

export const sessionMessageTitle = (sender: string) => `Message from ${sender}`;

export function sessionMessage(text: string): { sender: string; said: string } | null {
  const [head, ...rest] = text.split('\n\n');
  const sender = head.startsWith(OPENING) ? head.slice(OPENING.length).split('. ')[0] : '';
  return sender !== '' && sessionMessageText(sender, '') === `${head}\n\n` ? { sender, said: rest.join('\n\n') } : null;
}

export const MAYBE_REPEATED = 'The Dashboard app may have given you this message before: the session or the app ended'
  + ' before it was known to have arrived. If you already have it, do not act on it twice.';
// The same on a held notice, which is one line of a list.
export const MAYBE_REPEATED_SHORT = ' (you may have had this one before)';
