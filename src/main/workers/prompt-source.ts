// Whose turn a worker is on: main's, or yours. A turn you started by typing into a worker's pane is a
// conversation you are having with it, and its stop told to main as "stopped without a report" was a
// turn main spent on a worker it had nothing to do with: twelve of them in one session
// (workers-decision-1). So stop-notices.ts tells main nothing of a turn whose last typed prompt was
// yours.
//
// The prompt hook's source cannot tell who typed: main's `pane send` types into the pane, or hands a
// Claude screen its prompt, the way you do. What tells them apart is the prompt itself: every one main
// hands a worker carries the line asking for a report on a line of its own (asksForReport), whatever
// order its prompts and yours are submitted in, even joined into one.

// UserPromptSubmit's `source`: `user` from Claude Code's composer, `sdk` from an Agent SDK session, a
// Claude screen's. Both are a prompt somebody typed or sent. Anything else (`system` for a task
// notification or a peer's message, the wakeups) is the session waking itself on the turn it was on,
// and a hook that names none, an older Claude Code, decides nothing either.
export function isTyped(source: string | undefined): boolean {
  return source === 'user' || source === 'sdk';
}

export type PromptSources = {
  // The pane's prompt hook fired, with the source it named, whether the prompt asks for a report and
  // whether it is the app's by its text. Answers whether the person wrote it.
  prompted(id: string, source: string | undefined, handed: boolean, appWrote?: boolean): boolean;
  // The app puts bare words into the pane (`continue`), which the person could have typed as well: its
  // next typed prompt is not the person's. Called before they go in, as the prompt hook of an agent of
  // the runner's is told while they do.
  appPrompted(id: string): void;
  // Words of the app's are no longer on their way in: they were refused, or the pane's turn ended. A
  // prompt hook can leave out the source, and the note would then be spent on the person's next prompt.
  appPromptOver(id: string): void;
  // Whether the last typed prompt in the pane was yours.
  fromUser(id: string): boolean;
  // A restart brought the pane back, with whether its last typed prompt was yours.
  restore(id: string, fromUser: boolean): void;
  // The pane's worker is gone or started again: the first typed prompt after is the one it was
  // started on, main's, whoever started it (a run, a ship, the review loop, a resume).
  forget(id: string): void;
};

export function promptSources(): PromptSources {
  // Per pane, once a typed prompt has been seen: whether the last typed prompt was yours. The first is
  // main's even without the line, since a ship's or the review loop's agent is started on a prompt of
  // its own.
  const panes = new Map<string, boolean>();
  const appPrompts = new Set<string>();
  return {
    prompted(id, source, handed, appWrote = false) {
      if (!isTyped(source)) return false;
      const isYours = panes.has(id) && !handed;
      panes.set(id, isYours);
      const readsAsYours = isYours && !appWrote;
      const isAppPrompt = readsAsYours && appPrompts.has(id);
      // In a terminal, spent only on a prompt nothing else tells from yours: the app's own words can still
      // be behind it. An `sdk` prompt always spends it: the app's words to an agent of the runner's come
      // marked as handed, and the note would wait for yours.
      if (readsAsYours || source === 'sdk') appPrompts.delete(id);
      return readsAsYours && !isAppPrompt;
    },
    appPrompted: (id) => { appPrompts.add(id); },
    appPromptOver: (id) => { appPrompts.delete(id); },
    fromUser: (id) => panes.get(id) ?? false,
    restore: (id, fromUser) => { panes.set(id, fromUser); },
    forget(id) {
      panes.delete(id);
      appPrompts.delete(id);
    },
  };
}
