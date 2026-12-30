import type { DatabaseSync } from 'node:sqlite';
import type { AgentRecord, NoticeRecord, Question, SessionState, StateRecord } from '../../shared/agents/agent-record';
import type { ClosedReason, Protection, SessionLine } from '../../shared/agents/session-line';
import { flushRecords, inTransaction } from '../records/state';
import type { Held } from '../sandbox/looser-switches';
import { FIRST_SWITCHES, heldSwitches, type SandboxSwitches } from '../sandbox/sandbox-request';
import { isSpoolHeader, readLines, SPOOL_VERSION, type SpoolHeader } from './spool';

// The agents' sessions in the app's records, and the copying of their spools into them. A line and the
// mark of how far the copying got are written together, and a line is known by its number, so a crash at
// any point loses none and repeats none.

// `interrupted`: the agent, or the runner with it, ended before the session was done. `needs-you` holds
// while the agent is stopped too: its question waits for an answer, which resumes it. `closed` is over
// until somebody sends it something.
type StoredState = SessionState | 'interrupted' | 'closed';

// What its first start was given is kept by a resume, whatever the rules say since. The model and effort
// are the person's, once they picked one.
export type StoredSession = Omit<SpoolHeader, 'version' | 'session'> & {
  id: string;
  agentSession: string | null;
  state: StoredState;
  // Why it closed or was interrupted, in the runner's word or the agent's.
  reason: string | null;
  // Null until its agent opened the session.
  protection: Protection | null;
  copied: number;
};

export function heldAs({ level, switches }: Pick<StoredSession, 'level' | 'switches'>): Held {
  const readOnly = level === 'read-only';
  return { readOnly, switches: heldSwitches({ readOnly, switches }) };
}

// Its agent went, and nobody asked for that.
const INTERRUPTED: readonly ClosedReason[] = ['agent-ended', 'time-limit'];

// What a line makes of the session it is about.
function after(session: StoredSession, line: SessionLine): StoredSession {
  const copied = line.order;
  if (line.kind === 'opened') return { ...session, copied, agentSession: line.session, protection: line.protection, state: 'idle', reason: null };
  if (line.kind === 'chosen') return { ...session, copied, model: line.model, effort: line.effort };
  if (line.kind === 'closed') {
    // One that never opened cannot be resumed, so nothing would come of an answer or a message.
    const state = session.agentSession === null ? 'closed' : line.reason === 'question' ? 'needs-you' : INTERRUPTED.includes(line.reason) ? 'interrupted' : 'closed';
    return { ...session, copied, state, reason: line.detail ?? line.reason };
  }
  if (line.record.kind !== 'state' || line.session !== session.agentSession) return { ...session, copied };
  return { ...session, copied, state: line.record.state };
}

export type SpoolPlace = { header: SpoolHeader; next: number };

export type AgentStore = {
  // Copies what the spool has past `place`, where the last copy of it stopped, and answers where this one
  // did. Undefined while its first line is not whole. Throws for a file that is no spool this app can read.
  copy(file: string, place?: SpoolPlace): SpoolPlace | undefined;
  // Waits until what was copied is on the disk. Throws when it is not.
  flush(): void;
  session(id: string): StoredSession | undefined;
  sessions(): StoredSession[];
  // The last word on the session's own state in its last run, after the line `number`, and none before that
  // run's first turn.
  lastState(id: string, number?: number): StateRecord | undefined;
  // The lines after `number`, in order.
  lines(session: string, number: number): SessionLine[];
  // Whether anything was said in the session.
  isBegun(session: string): boolean;
  // Those of the session's last run that nobody answered.
  openQuestions(session: string): Question[];
  // What the person said in each session of the project, the newest session first.
  prompts(project: string): string[][];
  // Every session that says it is at work and is in no runner's hands is interrupted.
  interruptOthers(held: readonly string[]): void;
};

type Follower = {
  said(session: string, lines: SessionLine[]): void;
  // It ended with no line that says so.
  interrupted(session: string): void;
};

// `found`: hears each notice of the app's own once, when the records have it.
// `follow`: hears what the records have of a session once they have it, for its screen.
export function agentStore(database: DatabaseSync, found: (session: SpoolHeader, notice: NoticeRecord) => void, follow?: Follower): AgentStore {
  const select = 'SELECT id, agent, agent_session AS agentSession, project, role, folder, level, model, effort, switches, state, reason, protection, copied FROM agent_sessions';
  const one = database.prepare(`${select} WHERE id = ?`);
  const all = database.prepare(`${select} ORDER BY rowid`);
  const insert = database.prepare(`INSERT INTO agent_sessions (id, agent, project, role, folder, level, model, effort, switches, state, copied)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'idle', 0) ON CONFLICT (id) DO NOTHING`);
  const update = database.prepare('UPDATE agent_sessions SET agent_session = ?, state = ?, reason = ?, protection = ?, model = ?, effort = ?, copied = ? WHERE id = ?');
  const add = database.prepare('INSERT INTO agent_events (session, number, time, event) VALUES (?, ?, ?, ?)');
  const read = database.prepare('SELECT number, time, event FROM agent_events WHERE session = ? AND number > ? ORDER BY number');
  const firstMessage = database.prepare("SELECT 1 FROM agent_events WHERE session = ? AND event ->> '$.record.kind' = 'message' LIMIT 1");
  const inLastRun = "session = :session AND number > (SELECT coalesce(max(number), 0) FROM agent_events WHERE session = :session AND event ->> '$.kind' = 'opened')";
  const asked = database.prepare(`SELECT event ->> '$.record' AS record FROM agent_events
    WHERE ${inLastRun} AND event ->> '$.record.kind' = 'question' ORDER BY number`);
  const ownState = database.prepare(`SELECT event ->> '$.record' AS record FROM agent_events
    WHERE ${inLastRun} AND event ->> '$.record.kind' = 'state' AND event ->> '$.session' = :agentSession AND number > :number ORDER BY number DESC LIMIT 1`);
  // The text alone leaves the database: a message can hold megabytes of pictures.
  const prompts = database.prepare(`SELECT session, (
      SELECT group_concat(part.value ->> '$.text', '') FROM json_each(event, '$.record.content') AS part WHERE part.value ->> '$.type' = 'text'
    ) AS text FROM agent_sessions JOIN agent_events INDEXED BY agent_prompts ON agent_sessions.id = session
    WHERE project = ? AND event ->> '$.record.kind' = 'message' AND event ->> '$.record.who' = 'person'
    AND event ->> '$.session' = agent_sessions.agent_session ORDER BY agent_sessions.rowid DESC, number`);
  const interrupt = database.prepare(`UPDATE agent_sessions SET state = 'interrupted', reason = 'the runner ended'
    WHERE state NOT IN ('interrupted', 'closed') AND NOT (state = 'needs-you' AND reason = 'question') AND id NOT IN (SELECT value FROM json_each(?)) RETURNING id`);

  const sessionOf = (row: Record<string, unknown>): StoredSession =>
    // One stored before a switch was there has it as a start then had.
    ({ ...row, switches: { ...FIRST_SWITCHES, ...JSON.parse(String(row.switches)) as Partial<SandboxSwitches> }, protection: row.protection === null ? null : JSON.parse(String(row.protection)) as Protection }) as StoredSession;
  const session = (id: string): StoredSession | undefined => {
    const row = one.get(id);
    return row === undefined ? undefined : sessionOf(row);
  };

  // Those of them the records did not have.
  function keep(id: string, lines: SessionLine[]): SessionLine[] {
    const before = session(id);
    if (before === undefined) return [];
    const added: SessionLine[] = [];
    let now = before;
    for (const line of lines) {
      if (line.order <= now.copied) continue;
      const { order, time, ...event } = line;
      add.run(now.id, order, time, JSON.stringify(event));
      now = after(now, line);
      added.push(line);
    }
    if (now !== before) update.run(now.agentSession, now.state, now.reason, now.protection === null ? null : JSON.stringify(now.protection), now.model, now.effort, now.copied, now.id);
    return added;
  }

  return {
    copy(file, place) {
      const { values, next } = readLines(file, place?.next ?? 0);
      const header = place?.header ?? values.shift();
      if (header === undefined) return undefined;
      if (!isSpoolHeader(header)) throw new Error(`${file} does not say whose events it holds`);
      if (header.version > SPOOL_VERSION) throw new Error(`${file} was written by a newer Dashboard (version ${header.version}), so it was left for that`);
      if (place !== undefined && values.length === 0) return place;
      let added: SessionLine[] = [];
      inTransaction(database, () => {
        if (place === undefined) insert.run(header.session, header.agent, header.project, header.role, header.folder, header.level, header.model, header.effort, JSON.stringify(header.switches));
        added = keep(header.session, values as SessionLine[]);
      });
      if (added.length > 0) follow?.said(header.session, added);
      for (const line of added) if (line.kind === 'event' && line.record.kind === 'notice' && line.record.by === 'app') found(header, line.record);
      return { header, next };
    },
    flush: () => flushRecords(database),
    session,
    sessions: () => all.all().map(sessionOf),
    lines: (id, number) => read.all(id, number).map((row) => ({ order: Number(row.number), time: String(row.time), ...JSON.parse(String(row.event)) as object }) as SessionLine),
    isBegun: (id) => firstMessage.get(id) !== undefined,
    lastState(id, number = 0) {
      const row = ownState.get({ session: id, number, agentSession: session(id)?.agentSession ?? null });
      return row === undefined ? undefined : JSON.parse(String(row.record)) as StateRecord;
    },
    openQuestions(id) {
      const open = new Map<string, Question>();
      for (const row of asked.all({ session: id })) {
        const record = JSON.parse(String(row.record)) as Extract<AgentRecord, { kind: 'question' }>;
        if ('asks' in record) open.set(record.id, record);
        else open.delete(record.id);
      }
      return [...open.values()];
    },
    prompts(project) {
      const said = new Map<string, string[]>();
      for (const { session: id, text } of prompts.all(project)) {
        if (text !== null && text !== '') said.set(String(id), [...said.get(String(id)) ?? [], String(text)]);
      }
      return [...said.values()];
    },
    interruptOthers(held) {
      for (const { id } of interrupt.all(JSON.stringify(held))) follow?.interrupted(String(id));
    },
  };
}
