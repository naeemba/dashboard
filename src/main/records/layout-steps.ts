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
  // What one session or the app says to a session (docs/messages): written before it is handed over,
  // `id` its order. `key` names it to the session, and `carrier` is the key of the prompt it went in,
  // its own or, for a notice that only rides along, the prompt it rode on. No sender is the app. `state`:
  // `written`, not given to the session; `handed`, given, and the session has not said it took it;
  // `delivered`, it took it; `dropped`, taken back, or its receiver is gone. The notices held for each main
  // were in the `state` table until this step.
  `CREATE TABLE messages (
    id INTEGER PRIMARY KEY,
    key TEXT NOT NULL UNIQUE,
    time TEXT NOT NULL,
    sender_project TEXT,
    sender_place INTEGER,
    receiver_project TEXT NOT NULL,
    receiver_place INTEGER NOT NULL,
    text TEXT NOT NULL,
    urgency TEXT NOT NULL CHECK (urgency IN ('wakes', 'waits')),
    state TEXT NOT NULL CHECK (state IN ('written', 'handed', 'delivered', 'dropped')),
    carrier TEXT,
    repeated INTEGER NOT NULL DEFAULT 0,
    counted INTEGER NOT NULL DEFAULT 0
  ) STRICT;
  CREATE INDEX messages_by_receiver ON messages (receiver_project, receiver_place, state);
  CREATE INDEX messages_by_carrier ON messages (carrier);
  CREATE INDEX messages_counted ON messages (id) WHERE counted = 1;
  INSERT INTO messages (key, time, receiver_project, receiver_place, text, urgency, state)
    SELECT lower(hex(randomblob(16))), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), state.name, 0, held.value, 'waits', 'written'
    FROM state, json_each(state.value) AS held
    WHERE state.kind = 'held-notices' AND held.type = 'text'
    ORDER BY state.name, held.key;
  DELETE FROM state WHERE kind = 'held-notices';`,
  // The agents' sessions and what was said in them, copied from the runner's spool (agent-store.ts, which
  // has the words of `state`). `copied` is the number of the last line it has, and changes with it.
  // `agent_session` is the agent's own id, null until it opened one. A resume starts the agent with the
  // level, model, effort and sandbox switches of the session's start, null being the agent's own choice.
  `CREATE TABLE agent_sessions (
    id TEXT PRIMARY KEY,
    agent TEXT NOT NULL,
    agent_session TEXT,
    project TEXT NOT NULL,
    role TEXT NOT NULL,
    folder TEXT NOT NULL,
    level TEXT NOT NULL,
    model TEXT,
    effort TEXT,
    switches TEXT NOT NULL CHECK (json_valid(switches)),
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
  // What the person said in each session, for the search of earlier prompts: without it that reads every
  // word every agent of the project ever said. The words are agentStore's `prompts` query's.
  `CREATE INDEX agent_prompts ON agent_events (session, number)
    WHERE event ->> '$.record.kind' = 'message' AND event ->> '$.record.who' = 'person';`,
  // Whether an agent in the sandbox wrote the message, which only another one there is given
  // (messages-decision-8).
  'ALTER TABLE messages ADD COLUMN from_sandbox INTEGER NOT NULL DEFAULT 0;',
  // The session that was at the receiver's place when an agent in the sandbox wrote the message, which is given to
  // no other that may do more (messages-decision-9).
  'ALTER TABLE messages ADD COLUMN receiver_session TEXT;',
];
