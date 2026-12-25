import type { FileChange } from '../../shared/agents/agent-record';
import { isRecord, stringOrEmpty } from '../../shared/app/is-record';
import { gap, lineDiff, type DiffLine } from '../../shared/app/line-diff';

// A tool call as the chat pane folds it: one line saying what it did, and, for the tools that change a
// file, the change as a diff. The input is whatever the model sent, so every field is read as maybe
// missing — a call that was interrupted half-way can arrive with none of them.

function field(input: Record<string, unknown>, name: string): string | undefined {
  const value = input[name];
  return typeof value === 'string' ? value : undefined;
}

// The field that is a call, for each tool whose call is one field: its command, path, URL or query.
// A manager row allows only a call it can show this way (chat-row-call.ts).
export const CALL_FIELD: ReadonlyMap<string, string> = new Map([
  ['Bash', 'command'], ['Read', 'file_path'], ['Write', 'file_path'], ['Edit', 'file_path'],
  ['MultiEdit', 'file_path'], ['NotebookEdit', 'notebook_path'], ['Glob', 'pattern'], ['Grep', 'pattern'],
  ['WebFetch', 'url'], ['WebSearch', 'query'],
]);

// How long a one-line summary of a call runs before it is cut with an ellipsis.
export const CALL_WIDTH = 160;

// The one thing worth reading about each call without unfolding it. A tool not listed here says its
// first string argument, which for most MCP tools is the thing they were asked about. A checklist says
// how much of it is done.
export function toolSummary(name: string, input: Record<string, unknown>): string {
  const todos = todoChecklist(name, input);
  if (todos) return `${todos.filter((todo) => todo.status === 'completed').length}/${todos.length} done`;
  const pick = CALL_FIELD.get(name) ?? { Agent: 'description', Task: 'description', Skill: 'skill' }[name];
  const text = (pick ? field(input, pick) : Object.values(input).find((value) => typeof value === 'string')) ?? '';
  const line = String(text).split('\n')[0];
  return line.length > CALL_WIDTH ? `${line.slice(0, CALL_WIDTH - 1)}…` : line;
}

// The change a file tool asked for, or null for every other tool and for an edit that changes nothing,
// so its input shows instead. Write is a whole new file, so all of it is added; MultiEdit is its edits
// one after another, a gap row between each, since nothing says they sit next to each other.
export function toolDiff(name: string, input: Record<string, unknown>): DiffLine[] | null {
  if (name === 'Write') return (field(input, 'content') ?? '').split('\n').map((text) => ({ sign: '+', text }));
  const edits = name === 'Edit' ? [input] : name === 'MultiEdit' && Array.isArray(input.edits) ? input.edits.filter(isRecord) : [];
  const diffs = edits
    .map((edit) => lineDiff(field(edit, 'old_string') ?? '', field(edit, 'new_string') ?? ''))
    .filter((diff) => diff.length > 0);
  return diffs.length > 0 ? diffs.flatMap((diff, index) => (index > 0 ? [gap, ...diff] : diff)) : null;
}

// The change as the agent told it: its patch, line by line, or the text before and after.
export function changeDiff({ patch, before, after }: FileChange): DiffLine[] {
  if (patch === undefined) return lineDiff(before ?? '', after ?? '');
  // How many lines the hunk still has, of the text before and of the text after. A file's header stands only
  // where there are none left: inside a hunk, `--- x` is the line `-- x`, removed.
  let left = { before: 0, after: 0 };
  return patch.split('\n').flatMap((line): DiffLine[] => {
    if (line.startsWith('@@')) {
      const counts = /^@@ -\d+(?:,(\d+))? \+\d+(?:,(\d+))? @@/.exec(line);
      // One that gives no counts goes on to the next file.
      left = counts === null ? { before: Infinity, after: Infinity } : { before: Number(counts[1] ?? 1), after: Number(counts[2] ?? 1) };
      return [gap];
    }
    if (line.startsWith('diff ')) left = { before: 0, after: 0 };
    if (left.before <= 0 && left.after <= 0 && /^(--- |\+\+\+ )/.test(line)) return [];
    const [sign] = line;
    if (sign !== '+' && sign !== '\\') left.before -= 1;
    if (sign !== '-' && sign !== '\\') left.after -= 1;
    return sign === '+' || sign === '-' || sign === ' ' ? [{ sign, text: line.slice(1) }] : [];
  });
}

export type TodoItem = { text: string; status: 'pending' | 'in_progress' | 'completed' };

// The list a TodoWrite call put up, or an agent's plan, each item with its state, or null for every other tool. The item
// being worked on reads as its activeForm, the way Claude Code's own checklist says it.
export function todoChecklist(name: string, input: Record<string, unknown>): TodoItem[] | null {
  if ((name !== 'TodoWrite' && name !== 'Plan') || !Array.isArray(input.todos)) return null;
  return input.todos.filter(isRecord).map((todo) => {
    const status = todo.status === 'in_progress' || todo.status === 'completed' ? todo.status : 'pending';
    const text = (status === 'in_progress' && stringOrEmpty(todo.activeForm)) || stringOrEmpty(todo.content);
    return { text, status };
  });
}
