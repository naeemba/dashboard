// Per page slot, the end of a session that died still being told to its screen: its `ended` waits on
// the journal (endedWith), and a prompt or a new session in that time would land before it, and the
// `ended` would wipe them. What comes after is held until the end is told.
export function slotEndings(): {
  ending(slot: number, tell: () => Promise<void>): Promise<void>;
  after(slot: number, then: () => void): void;
  settled(slot: number): Promise<void>;
} {
  const pending = new Map<number, Promise<void>>();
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
      if (told) void told.then(then);
      else then();
    },
    settled: (slot) => pending.get(slot) ?? Promise.resolve(),
  };
}
