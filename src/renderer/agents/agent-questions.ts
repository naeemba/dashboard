import type { Question, QuestionAnswer } from '../../shared/agents/agent-record';
import type { ChatEntry } from '../../shared/chat/chat-transcript';
import { choiceAt, numbered } from '../chat/chat-row-answers';
import { onOneLine } from '../chat/chat-row-call';
import { CALL_WIDTH } from '../chat/chat-tools';

// What an agent of the runner's asks, as its ask box and its manager row say it.

type ToolEntry = Extract<ChatEntry, { kind: 'tool' }>;

// The call a permission is about, a subagent's own among them.
export function callAsked(question: Question, entries: ChatEntry[]): ToolEntry | undefined {
  const id = question.asks === 'permission' ? question.toolCall : undefined;
  if (id === undefined) return undefined;
  for (const entry of entries) {
    if (entry.kind !== 'tool') continue;
    const found = entry.id === id ? entry : callAsked(question, entry.steps ?? []);
    if (found !== undefined) return found;
  }
  return undefined;
}

export function questionTitle(question: Question, call: ToolEntry | undefined): string {
  return question.title || call?.about || (call ? `May the agent use ${call.name}?` : 'The agent asks for your permission');
}

// All that the question is about on one line, the command and where it runs. Null when a row cannot show
// that: it is too long, there is no command, or a description says more, such as which closed files the
// command would reach.
function wholeCall(question: Question): string | null {
  if (question.asks !== 'permission' || !question.command?.trim() || question.description) return null;
  const line = `${onOneLine(question.command)}${question.folder ? ` (in ${question.folder})` : ''}`;
  return line.length > CALL_WIDTH ? null : line;
}

// The choices a digit on the row picks. Only for a call the row shows whole: anything else is answered on
// the screen, so nobody allows what they have not read.
const rowChoices = (question: Question): { id: string; name: string }[] =>
  (question.asks === 'permission' && wholeCall(question) !== null ? question.choices.slice(0, 9) : []);

export function questionLines(question: Question, title: string): string[] {
  return numbered(wholeCall(question) ?? title, rowChoices(question).map(({ name }) => name));
}

export const takesDigit = (question: Question): boolean => rowChoices(question).length > 0;

// Null for a key that is none of the digits listed.
export function digitAnswer(question: Question, key: string): QuestionAnswer | null {
  const choice = choiceAt(rowChoices(question), key);
  return choice === undefined ? null : { choice: choice.id };
}
