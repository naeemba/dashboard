import type { DatabaseSync } from 'node:sqlite';

// What the app records as having happened. A new kind is a member of this union; `detail` is what its
// reader will want beside the project (its folder) and the card.
export type AppEvent = {
  kind: 'card.moved'; project: string; card: string;
  detail: { from: string; to: string; by: 'app' | 'command' };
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
