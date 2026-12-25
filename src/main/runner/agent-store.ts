import type { DatabaseSync } from 'node:sqlite';
import type { AgentRecord, NoticeRecord, SessionState } from '../../shared/agents/agent-record';
import { inTransaction } from '../records/state';
import type { SandboxSwitches } from '../sandbox/sandbox-request';
import type { Protection, Question } from './runner-protocol';
import { isSpoolHeader, readLines, SPOOL_VERSION, type ClosedReason, type SpoolHeader, type SpoolLine } from './spool';

// The agents' sessions in the app's records, and the copying of their spools into them. A line and the
// mark of how far the copying got are written together, and a line is known by its number, so a crash at
// any point loses none and repeats none.

// `interrupted`: the agent, or the runner with it, ended before the session was done. `needs-you` holds
// while the agent is stopped too: its question waits for an answer, which resumes it. `closed` is over
// until somebody sends it something.
type StoredState = SessionState | 'interrupted' | 'closed';

// What its first start was given is kept by a resume, whatever the rules say since.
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

const INTERRUPTED: ClosedReason[] = ['agent-ended', 'time-limit'];

// What a line makes of the session it is about.
function after(session: StoredSession, line: SpoolLine): StoredSession {
  const copied = line.order;
  if (line.kind === 'opened') return { ...session, copied, agentSession: line.session, protection: line.protection, state: 'idle', reason: null };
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
  session(id: string): StoredSession | undefined;
  sessions(): StoredSession[];
  // The lines after `number`, in order.
  lines(session: string, number: number): SpoolLine[];
  // Those of the session's last run that nobody answered.
  openQuestions(session: string): Question[];
  // Every session that says it is at work and is in no runner's hands is interrupted.
  interruptOthers(held: readonly string[]): void;
};

// `found`: hears each notice of the app's own once, when the records have it.
export function agentStore(database: DatabaseSync, found: (session: StoredSession, notice: NoticeRecord) => void = () => undefined): AgentStore {
  const select = 'SELECT id, agent, agent_session AS agentSession, project, role, folder, level, model, effort, switches, state, reason, protection, copied FROM agent_sessions';
  const one = database.prepare(`${select} WHERE id = ?`);
  const all = database.prepare(`${select} ORDER BY rowid`);
  const insert = database.prepare(`INSERT INTO agent_sessions (id, agent, project, role, folder, level, model, effort, switches, state, copied)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'idle', 0) ON CONFLICT (id) DO NOTHING`);
  const update = database.prepare('UPDATE agent_sessions SET agent_session = ?, state = ?, reason = ?, protection = ?, copied = ? WHERE id = ?');
  const add = database.prepare('INSERT INTO agent_events (session, number, time, event) VALUES (?, ?, ?, ?)');
  const read = database.prepare('SELECT number, time, event FROM agent_events WHERE session = ? AND number > ? ORDER BY number');
  const asked = database.prepare(`SELECT event ->> '$.record' AS record FROM agent_events
    WHERE session = :session AND event ->> '$.record.kind' = 'question'
    AND number > (SELECT coalesce(max(number), 0) FROM agent_events WHERE session = :session AND event ->> '$.kind' = 'opened') ORDER BY number`);
  const interrupt = database.prepare(`UPDATE agent_sessions SET state = 'interrupted', reason = 'the runner ended'
    WHERE state NOT IN ('interrupted', 'closed') AND NOT (state = 'needs-you' AND reason = 'question') AND id NOT IN (SELECT value FROM json_each(?))`);

  const sessionOf = (row: Record<string, unknown>): StoredSession =>
    ({ ...row, switches: JSON.parse(String(row.switches)) as SandboxSwitches, protection: row.protection === null ? null : JSON.parse(String(row.protection)) as Protection }) as StoredSession;
  const session = (id: string): StoredSession | undefined => {
    const row = one.get(id);
    return row === undefined ? undefined : sessionOf(row);
  };

  function keep(id: string, lines: SpoolLine[]): NoticeRecord[] {
    const before = session(id);
    if (before === undefined) return [];
    const notices: NoticeRecord[] = [];
    let now = before;
    for (const line of lines) {
      if (line.order <= now.copied) continue;
      const { order, time, ...event } = line;
      add.run(now.id, order, time, JSON.stringify(event));
      now = after(now, line);
      if (line.kind === 'event' && line.record.kind === 'notice' && line.record.by === 'app') notices.push(line.record);
    }
    if (now !== before) update.run(now.agentSession, now.state, now.reason, now.protection === null ? null : JSON.stringify(now.protection), now.copied, now.id);
    return notices;
  }

  return {
    copy(file, place) {
      const { values, next } = readLines(file, place?.next ?? 0);
      const header = place?.header ?? values.shift();
      if (header === undefined) return undefined;
      if (!isSpoolHeader(header)) throw new Error(`${file} does not say whose events it holds`);
      if (header.version > SPOOL_VERSION) throw new Error(`${file} was written by a newer Dashboard (version ${header.version}), so it was left for that`);
      if (place !== undefined && values.length === 0) return place;
      let notices: NoticeRecord[] = [];
      inTransaction(database, () => {
        if (place === undefined) insert.run(header.session, header.agent, header.project, header.role, header.folder, header.level, header.model, header.effort, JSON.stringify(header.switches));
        notices = keep(header.session, values as SpoolLine[]);
      });
      const told = notices.length === 0 ? undefined : session(header.session);
      if (told !== undefined) for (const notice of notices) found(told, notice);
      return { header, next };
    },
    session,
    sessions: () => all.all().map(sessionOf),
    lines: (id, number) => read.all(id, number).map((row) => ({ order: Number(row.number), time: String(row.time), ...JSON.parse(String(row.event)) as object }) as SpoolLine),
    openQuestions(id) {
      const open = new Map<string, Question>();
      for (const row of asked.all({ session: id })) {
        const record = JSON.parse(String(row.record)) as Extract<AgentRecord, { kind: 'question' }>;
        if ('asks' in record) open.set(record.id, record);
        else open.delete(record.id);
      }
      return [...open.values()];
    },
    interruptOthers: (held) => { interrupt.run(JSON.stringify(held)); },
  };
}
