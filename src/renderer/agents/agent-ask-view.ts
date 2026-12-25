import type { Question, QuestionAnswer } from '../../shared/agents/agent-record';
import type { ChatEntry } from '../../shared/chat/chat-transcript';
import { askForm, createAskRows, paragraph } from '../chat/chat-ask-rows';
import { toolBody } from '../chat/chat-entries';
import { callAsked, questionTitle } from './agent-questions';

// The box over the prompt that holds what an agent of the runner's waits on: a permission, with the
// choices the agent gave, or a form.

export type AgentAsk = {
  element: HTMLElement;
  show(question: Question | null, entries: ChatEntry[]): void;
  focus(): void;
};

export function createAgentAsk(onAnswer: (question: string, answer: QuestionAnswer) => void): AgentAsk {
  const rows = createAskRows();

  // The command the agent named, or else the call as the conversation draws it.
  function about(question: Extract<Question, { asks: 'permission' }>, call: ReturnType<typeof callAsked>): HTMLElement[] {
    const { description, command, folder } = question;
    return [
      ...(description ? [paragraph(description)] : []),
      ...(command ? toolBody('', { command }, null) : call ? toolBody(call.name, call.input, null, [], call.changes) : []),
      ...(folder ? [paragraph(`In ${folder}`)] : []),
    ];
  }

  return {
    element: rows.element,
    show(question, entries) {
      if (question === null) return rows.hide();
      const call = callAsked(question, entries);
      const title = questionTitle(question, call);
      const { id } = question;
      if (question.asks === 'form') {
        askForm(rows, { title, about: [], schema: question.form, accept: (values) => onAnswer(id, { values }), decline: () => onAnswer(id, { none: 'declined' }) });
        return;
      }
      const choices = question.choices.map((choice) => rows.row(choice.name, '', () => onAnswer(id, { choice: choice.id })));
      rows.draw(title, about(question, call), choices, 0);
    },
    focus: rows.focus,
  };
}
