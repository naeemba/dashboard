// Per page slot, the end of a session that died still being told to its screen: its `ended` waits on
// the journal (memoryEnding), and a prompt or a new session in that time would land before it, and the
// `ended` would wipe them. What comes after is held until the end is told, unless the slot is
// stopped first (drop): a prompt held for a page closed in that time never starts a session.
export function slotEndings(): {
  ending(slot: number, tell: () => Promise<void>): Promise<void>;
  after(slot: number, then: () => void): void;
  settled(slot: number): Promise<void>;
  drop(slot: number): void;
} {
  const pending = new Map<number, Promise<void>>();
  const drops = new Map<number, number>();
  return {
    ending(slot, tell) {
      const told: Promise<void> = tell().catch(() => undefined).then(() => {
        if (pending.get(slot) === told) pending.delete(slot);
      });
      pending.set(slot, told);
      return told;
    },
    // Run at once when no end is being told, so nothing waits a tick for an end that is not there.
    after(slot, then) {
      const told = pending.get(slot);
      if (!told) return then();
      const drop = drops.get(slot) ?? 0;
      void told.then(() => { if ((drops.get(slot) ?? 0) === drop) then(); });
    },
    settled: (slot) => pending.get(slot) ?? Promise.resolve(),
    drop: (slot) => { drops.set(slot, (drops.get(slot) ?? 0) + 1); },
  };
}
