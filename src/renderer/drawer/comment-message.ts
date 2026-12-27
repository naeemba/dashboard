import { baseName } from '../../shared/app/base-name';
import { lineSpan, type LineComment } from './line-comments';

// What a diff's comments are to the person, a chip each over the message box, and to the agent, written
// out under the message they go with (drawer-decision-16).

const HOW_TO_ANSWER = 'Answer my comments below one by one, in order. Head each answer with its comment: the file and line, then my words. '
  + 'Where one asks for a change, make it and say what you did. Line numbers are from when I wrote each; go by the quoted lines.';

// The branch the lines are on, which may not be the one its agent has checked out by now, and the folder for
// an agent that is not in it, main. Null before any agent has the comment.
export type CommentFolder = { branch: string; folder?: string } | null;

export function chipLabel(comment: LineComment): string {
  return `${baseName(comment.name)}:${lineSpan(comment)} · ${comment.text.replace(/\s+/g, ' ')}`;
}

export function commentPlace(comment: LineComment, at: CommentFolder): string {
  const lines = `${comment.name}:${lineSpan(comment)}${comment.side === 'before' ? ' (removed)' : ''}`;
  const whose = [...(at?.branch ? [`branch ${at.branch}`] : []), ...(at?.folder === undefined ? [] : [`in ${at.folder}`])];
  return [lines, ...(whose.length === 0 ? [] : [whose.join(' ')])].join(', ');
}

// The message as it goes: what was typed, then the comments in the order they were written.
export function withComments(typed: string, comments: readonly { comment: LineComment; at: CommentFolder }[]): string {
  if (comments.length === 0) return typed;
  const entries = comments.map(({ comment, at }) => [`### ${commentPlace(comment, at)}`, ...comment.quote.map((line) => `> ${line}`), comment.text].join('\n'));
  return [...(typed === '' ? [] : [typed]), HOW_TO_ANSWER, ...entries].join('\n\n');
}

// A slash command would take comments after it as what the command is told.
export function startsCommand(text: string): boolean {
  return /^\s*\/[a-z][\w:-]*(\s|$)/i.test(text);
}
