// The slots whose session is mid-turn: from a prompt sent until its session state says idle, or the
// session ends. A `requires_action` (a question waiting) counts. The session actions refuse a change
// of conversation under one (ConversationPorts.working).
//
// A session the screen host kept through a restart may have been started by an older build, without
// CLAUDE_CODE_EMIT_SESSION_STATE_EVENTS: it never says idle. So a prompt marks a slot only once its
// session is known to report its turns (one this app started, or one that has sent a state), and a
// kept one taken back busy is marked from the host's word and cleared by its turn's result.
export type MidTurns = {
  // A session is starting for the slot: `kept` is what the screen host kept of it, undefined for one
  // this app starts.
  started(slot: number, kept: { busy: boolean } | undefined): void;
  sent(slot: number): void;
  stateChanged(slot: number, midTurn: boolean): void;
  // A turn's result: the end of the turn for a session that never reports its state.
  resulted(slot: number): void;
  // The app closed the slot's session, which may be followed by the next one at once.
  stopped(slot: number): void;
  // The session ended. One the app stopped was cleared by stopped(), and the slot may be mid-turn in
  // the next session already.
  ended(slot: number, stoppedByApp: boolean): void;
  has(slot: number): boolean;
};

export function midTurns(): MidTurns {
  const under = new Set<number>();
  const reporting = new Set<number>();
  const forget = (slot: number): void => {
    under.delete(slot);
    reporting.delete(slot);
  };
  return {
    started(slot, kept) {
      forget(slot);
      if (kept === undefined) reporting.add(slot);
      else if (kept.busy) under.add(slot);
    },
    sent(slot) {
      if (reporting.has(slot)) under.add(slot);
    },
    stateChanged(slot, midTurn) {
      reporting.add(slot);
      if (midTurn) under.add(slot);
      else under.delete(slot);
    },
    resulted(slot) {
      if (!reporting.has(slot)) under.delete(slot);
    },
    stopped: forget,
    ended(slot, stoppedByApp) {
      if (!stoppedByApp) forget(slot);
    },
    has: (slot) => under.has(slot),
  };
}
