import { clockTime } from '../../shared/chat/chat-status';

// What `pane report` still says of a worker after its pane was let go of: when, by whom, and the last
// message it ended a turn with. Without it, a main asking after a released worker was told only that
// the pane was not its project's, or not open, and went looking for the report elsewhere.

// `inPane` until the pane closes: till then a new worker run in it (a review's start) has its report
// say what this one ended with, until the new one ends a turn of its own.
export type ReleasedPane = { at: number; by: string; name: string; lastMessage: string | undefined; inPane: boolean };

export type ReleasedPanes = ReturnType<typeof releasedPanes>;

// Kept per pane id until the next worker in that pane is let go of: a pane id names a few dozen places,
// so this never grows past them.
export function releasedPanes() {
  const released = new Map<string, ReleasedPane>();
  // Who asked for each release still running, read as the worker is let go of; anything else letting
  // one go (its stop, its card finished, its pane closed) is the app's doing.
  const askers = new Map<string, { by: string }>();
  return {
    async askedBy<T>(id: string, by: string, release: () => Promise<T>): Promise<T> {
      const asker = { by };
      askers.set(id, asker);
      try {
        return await release();
      } finally {
        // By then the pane may have dropped, and another worker's release of that number begun.
        if (askers.get(id) === asker) askers.delete(id);
      }
    },
    letGo(id: string, name: string, lastMessage: string | undefined, at: number): void {
      released.set(id, { at, by: askers.get(id)?.by ?? 'the app', name, lastMessage, inPane: true });
    },
    // The pane closed, by a release or by hand: whatever runs there next is somebody else's work.
    // The release that closed it may still run, stopping the old worker's scopes.
    leftPane(id: string): void {
      askers.delete(id);
      const pane = released.get(id);
      if (pane !== undefined) pane.inPane = false;
    },
    previous(id: string): string | undefined {
      const pane = released.get(id);
      return pane?.inPane === true ? pane.lastMessage : undefined;
    },
    report(id: string): string | undefined {
      const pane = released.get(id);
      return pane === undefined ? undefined : releasedReport(id, pane);
    },
  };
}

function releasedReport(id: string, { at, by, name, lastMessage }: ReleasedPane): string {
  return `${id} was released at ${clockTime(at) ?? 'an unknown time'} by ${by}; ${name}'s last message:\n\n`
    + (lastMessage ?? 'It had not ended a turn.');
}
