import { keptComments, parseComments, type LineComment } from './line-comments';

// The comments on branches' diffs, one list for the window, which the diff viewer writes and Explorer
// lists. Kept in the window's own storage across a restart, as the drawer's width is: nothing in main
// reads them until they are sent.
const KEY = 'diff-comments';

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>;

export function commentStore(storage: () => Storage) {
  let comments: LineComment[] | null = null;
  const listeners = new Set<() => void>();
  const all = (): LineComment[] => (comments ??= parseComments(storage().getItem(KEY)));
  function keep(next: LineComment[]): void {
    comments = keptComments(next);
    storage().setItem(KEY, JSON.stringify(comments));
    for (const listener of listeners) listener();
  }
  return {
    all,
    // Added, or put in place of the one with its id.
    put(comment: LineComment): void {
      const known = all().some((each) => each.id === comment.id);
      keep(known ? all().map((each) => (each.id === comment.id ? comment : each)) : [...all(), comment]);
    },
    remove(id: string): void {
      keep(all().filter((comment) => comment.id !== id));
    },
    // One edited while they were on their way is still to send: the agent has its older words.
    markSent(sent: readonly LineComment[]): void {
      const wasSent = (comment: LineComment): boolean => sent.some((each) => each.id === comment.id && each.text === comment.text);
      keep(all().map((comment) => (wasSent(comment) ? { ...comment, sent: true as const } : comment)));
    },
    // Told after every change; answers with the way to stop.
    onChange(listener: () => void): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export const diffComments = commentStore(() => window.localStorage);
