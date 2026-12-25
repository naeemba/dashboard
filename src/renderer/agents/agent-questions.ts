import type { Question, QuestionAnswer } from '../../shared/agents/agent-record';
import type { ChatEntry } from '../../shared/chat/chat-transcript';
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

// The command as one line, null when the manager's row cannot show all of it.
function wholeCommand(question: Question): string | null {
  const command = question.asks === 'permission' ? question.command?.trim() : undefined;
  if (!command) return null;
  const line = command.split(/\s*\n\s*/).join(' ⏎ ');
  return line.length > CALL_WIDTH ? null : line;
}

// The choices a digit on the row picks. Only for a command the row shows whole: anything else is answered
// on the screen, so nobody allows what they have not read.
const rowChoices = (question: Question): { id: string; name: string }[] =>
  (question.asks === 'permission' && wholeCommand(question) !== null ? question.choices.slice(0, 9) : []);

export function questionLines(question: Question, title: string): string[] {
  return [wholeCommand(question) ?? title, ...rowChoices(question).map(({ name }, index) => `${index + 1}. ${name}`)];
}

export const takesDigit = (question: Question): boolean => rowChoices(question).length > 0;

// Null for a key that is none of the digits listed.
export function digitAnswer(question: Question, key: string): QuestionAnswer | null {
  const choice = /^[1-9]$/.test(key) ? rowChoices(question).at(Number(key) - 1) : undefined;
  return choice === undefined ? null : { choice: choice.id };
}
