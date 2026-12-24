import type { DatabaseSync } from 'node:sqlite';

// Who moved a card. `outside` is every move the app did not write itself, told by the board's files
// changing: the `board` command, a pull or sync that brought in somebody else's, an edit by hand.
export type MovedBy = 'app' | 'outside';

// What the app records as having happened. A new kind is a member of this union; `detail` is what its
// reader will want beside the project (its folder) and the card.
export type AppEvent = {
  kind: 'card.moved'; project: string; card: string;
  detail: { from: string; to: string; by: MovedBy };
};

// Adds an event to the records, stamped now. A write that fails costs that event and nothing else: the
// card has already moved, and its move must not be reported as failed.
export function eventWriter(database: DatabaseSync, failed: (error: unknown) => void): (event: AppEvent) => void {
  const insert = database.prepare('INSERT INTO events (time, kind, project, card, detail) VALUES (?, ?, ?, ?, ?)');
  return ({ kind, project, card, detail }) => {
    try {
      insert.run(new Date().toISOString(), kind, project, card, JSON.stringify(detail));
    } catch (error: unknown) {
      failed(error);
    }
  };
}
