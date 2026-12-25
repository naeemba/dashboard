import { startsCommand, withComments, type CommentFolder } from './comment-message';
import { diffComments, type commentStore } from './comment-store';
import type { LineComment } from './line-comments';

// Which pane's message each waiting comment goes with (drawer-decision-16). The chips over a message box
// are the store's own comments, so one reworded or deleted in the changes panel is so there too, and the
// text in the box is never touched. Which pane is kept for the window's life: after a restart the send key
// asks again.

export type LeavingMessage = {
  // What was typed with the comments written out under it.
  text: string;
  // Whether it reached the agent. Its comments are sent, or waiting on the pane again.
  settled(isSent: boolean): void;
};

// ponytail: messages remembered for being taken back with Up; an older one comes back written out.
const LEFT_KEPT = 50;

export function commentChips(store: ReturnType<typeof commentStore>) {
  const homes = new Map<string, { pane: string; at: CommentFolder }>();
  // On their way to an agent that has not said it has them.
  let going: LineComment[] = [];
  let left: { pane: string; text: string; typed: string; comments: LineComment[] }[] = [];
  const whenSent = new Map<string, () => void>();
  // What draws each pane's chips.
  const listeners = new Map<string, () => void>();
  const changed = (): void => { for (const listener of listeners.values()) listener(); };
  store.onChange(changed);

  // One reworded on its way is waiting: the agent is getting its older words.
  const isWaiting = (comment: LineComment): boolean =>
    comment.sent !== true && !going.some(({ id, text }) => id === comment.id && text === comment.text);
  const on = (pane: string): LineComment[] => store.all().filter((comment) => homes.get(comment.id)?.pane === pane && isWaiting(comment));

  return {
    isWaiting,
    on,
    folderOf: (id: string): CommentFolder => homes.get(id)?.at ?? null,
    place(id: string, pane: string, at: CommentFolder): void {
      homes.set(id, { pane, at });
      changed();
    },
    // A message leaves the pane with every comment on it, or those of `only`; a command goes alone.
    leave(pane: string, typed: string, only?: readonly LineComment[]): LeavingMessage {
      const comments = startsCommand(typed) ? [] : on(pane).filter(({ id }) => only === undefined || only.some((each) => each.id === id));
      const text = withComments(typed, comments.map((comment) => ({ comment, at: homes.get(comment.id)?.at ?? null })));
      going = [...going, ...comments];
      if (comments.length > 0) changed();
      return {
        text,
        settled(isSent) {
          if (comments.length === 0) return;
          going = going.filter((comment) => !comments.includes(comment));
          if (!isSent) return changed();
          left = [...left, { pane, text, typed, comments }].slice(-LEFT_KEPT);
          store.markSent(comments);
          whenSent.get(pane)?.();
          whenSent.delete(pane);
        },
      };
    },
    // Run once, as the pane's next message with comments in it is sent.
    onceSent(pane: string, say: () => void): void {
      whenSent.set(pane, say);
    },
    // A message taken back before the agent read it: its comments wait on the pane again, and the answer
    // is what goes in the box.
    back(pane: string, text: string): string {
      const message = left.findLast((each) => each.pane === pane && text.includes(each.text));
      if (message === undefined) return text;
      left = left.filter((each) => each !== message);
      const kept = new Set(store.all().map(({ id }) => id));
      for (const comment of message.comments) if (kept.has(comment.id)) store.put(comment);
      return text.replace(message.text, () => message.typed);
    },
    onChange(pane: string, listener: () => void): void {
      listeners.set(pane, listener);
    },
    // The pane is gone. Its number is the next one opened's, whose agent has nothing to do with its
    // comments: they wait in the changes panel for the send key.
    forget(pane: string): void {
      listeners.delete(pane);
      whenSent.delete(pane);
      left = left.filter((message) => message.pane !== pane);
      for (const [id, home] of homes) if (home.pane === pane) homes.delete(id);
    },
  };
}

export const paneChips = commentChips(diffComments);
