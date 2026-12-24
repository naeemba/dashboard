// The layout of the app's records, as the steps that make it, in order. A file says in its
// `user_version` how many it has had, and openRecords runs the rest in one transaction.
//
// Only ever added to: a step that has shipped has run on people's files and never runs there again
// (records-rule-1). A step holds no BEGIN or COMMIT, which would end the transaction around them all.
export const LAYOUT_STEPS: readonly string[] = [
  // What happened, when, and to which card. `time` is ISO in UTC and `detail` JSON, its shape events.ts's.
  // The triggers hold it to being added to only, whichever code writes.
  `CREATE TABLE events (
    id INTEGER PRIMARY KEY,
    time TEXT NOT NULL,
    kind TEXT NOT NULL,
    project TEXT,
    card TEXT,
    detail TEXT NOT NULL
  ) STRICT;
  CREATE TRIGGER events_never_changed BEFORE UPDATE ON events
    BEGIN SELECT RAISE(ABORT, 'events are only added to'); END;
  CREATE TRIGGER events_never_removed BEFORE DELETE ON events
    BEGIN SELECT RAISE(ABORT, 'events are only added to'); END;`,
];
