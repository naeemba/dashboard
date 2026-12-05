// Panes whose session is being replaced: a review's start, from the swap that drops the pane's screen
// to the new agent's start. In between, text for the pane would land in its hidden shell, or in a
// session about to be stopped, and `pane send` would still answer `typed`. Nothing is typed into one
// instead (panePrompt), and the door that has someone to tell says why.
export function paneHandovers() {
  const replacing = new Map<string, { why: string }>();
  return {
    // From now until the call it answers, text for the pane is refused with `why`. A later begin on
    // the same pane is not ended by an earlier one's call.
    begin(id: string, why: string): () => void {
      const mark = { why };
      replacing.set(id, mark);
      return () => {
        if (replacing.get(id) === mark) replacing.delete(id);
      };
    },
    // Why nothing is typed into the pane now, or null when text may go to it.
    refusal(id: string): string | null {
      const mark = replacing.get(id);
      return mark === undefined ? null : `nothing typed into ${id}: ${mark.why}`;
    },
  };
}
