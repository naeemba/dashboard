import type { SandboxSwitches } from '../sandbox/sandbox-request';
import type { AnsweredQuestion, PermissionLevel, Question } from './runner-protocol';

// What a permission level does: which limits it closes for a start, and which questions it answers for
// the person. "Read only" is held by the sandbox and not by the answers: an agent asks before `ls` too.

export function switchesFor(level: PermissionLevel, switches: SandboxSwitches): SandboxSwitches {
  return level === 'read-only' ? { ...switches, pushing: false, sharedTemporaryFolder: false, docker: false } : switches;
}

// The choice that answers the question, or null for one the person has to answer. Always the yes to this
// one call: "always" is a rule in the agent's own settings, which are the person's. A form asks what only
// a person knows. And with no sandbox to hold it, nothing is let through.
export function answerFor(level: PermissionLevel, isProtected: boolean, question: Question): string | null {
  if (question.asks !== 'permission' || level === 'ask' || !isProtected) return null;
  return question.choices.find((choice) => choice.effect === 'allow_once')?.id ?? null;
}

// The person's answer to a question the agent was stopped at, for the same question asked again after the
// resume. Null for any other, and for one that names nothing to compare.
export function answerAgain({ question: before, answer }: AnsweredQuestion, question: Question): string | null {
  if (before.asks !== 'permission' || question.asks !== 'permission' || !('choice' in answer)) return null;
  const isSame = question.title === before.title && question.command === before.command && question.folder === before.folder;
  if (!isSame || (question.title === '' && question.command === undefined)) return null;
  const effect = before.choices.find((choice) => choice.id === answer.choice)?.effect;
  return question.choices.find((choice) => choice.effect === effect)?.id ?? null;
}

// What the agent is told of an answer given while it was stopped.
export function answerText({ question, answer }: AnsweredQuestion): string {
  const asked = question.asks === 'permission' ? [question.title, question.command].filter(Boolean).join(': ') : question.title;
  const chosen = 'choice' in answer && question.asks === 'permission' ? question.choices.find((choice) => choice.id === answer.choice)?.name : undefined;
  const said = 'values' in answer ? JSON.stringify(answer.values) : chosen ?? 'No answer';
  return `You were stopped while you waited for an answer to this question: ${asked}\nThe answer is: ${said}\nGo on with your work from there.`;
}
