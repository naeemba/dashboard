// Each worker's notice that is written down for its main and not told yet (stop-notices.ts's `due`),
// by the pane: the main it is for, and the message it is (docs/messages).
export function noticeDrafts(ports: { draft(slot: number, text: string): string; withdraw(slot: number, messageId: string): void }) {
  const drafts = new Map<string, { slot: number; key: string }>();
  return {
    write(id: string, slot: number, text: string): void { drafts.set(id, { slot, key: ports.draft(slot, text) }); },
    // The one to tell now, or undefined for a notice nothing was written for.
    take(id: string): string | undefined {
      const draft = drafts.get(id);
      drafts.delete(id);
      return draft?.key;
    },
    callOff(id: string): void {
      const draft = drafts.get(id);
      drafts.delete(id);
      if (draft !== undefined) ports.withdraw(draft.slot, draft.key);
    },
  };
}
