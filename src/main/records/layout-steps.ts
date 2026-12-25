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
  // What the app puts back after a restart, one JSON value per row: `name` is the project, the log or
  // whatever else tells one row of a kind from the next, '' for a kind that is one value
  // (records-decision-5). The other table is which of 2.x's files have been read in (import-files.ts).
  `CREATE TABLE state (
    kind TEXT NOT NULL,
    name TEXT NOT NULL,
    value TEXT NOT NULL CHECK (json_valid(value)),
    PRIMARY KEY (kind, name)
  ) STRICT;
  CREATE TABLE imported_files (
    name TEXT PRIMARY KEY,
    time TEXT NOT NULL,
    outcome TEXT NOT NULL
  ) STRICT;`,
  // The agents' sessions and what was said in them, copied from the runner's spool (agent-store.ts, which
  // has the words of `state`). `copied` is the number of the last line it has, and changes with it.
  // `agent_session` is the agent's own id, null until it opened one.
  `CREATE TABLE agent_sessions (
    id TEXT PRIMARY KEY,
    agent TEXT NOT NULL,
    agent_session TEXT,
    project TEXT NOT NULL,
    role TEXT NOT NULL,
    folder TEXT NOT NULL,
    level TEXT NOT NULL,
    state TEXT NOT NULL,
    reason TEXT,
    protection TEXT CHECK (json_valid(protection)),
    copied INTEGER NOT NULL
  ) STRICT;
  CREATE TABLE agent_events (
    session TEXT NOT NULL REFERENCES agent_sessions (id),
    number INTEGER NOT NULL,
    time TEXT NOT NULL,
    event TEXT NOT NULL CHECK (json_valid(event)),
    PRIMARY KEY (session, number)
  ) STRICT, WITHOUT ROWID;`,
];
