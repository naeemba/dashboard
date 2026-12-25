import type { AgentAbilities, AgentRecord } from './agent-record';

// A session's lines, in the order they were said: as its spool holds them, then the records, and as its
// screen reads them.

export type Protection = { isProtected: true; notes: string[] } | { isProtected: false; reason: string };

// Why the runner let a session go. `question`: it waits for the person's answer, and nobody was there.
export type ClosedReason = 'finished' | 'question' | 'stopped' | 'time-limit' | 'agent-ended' | 'could-not-start';

export type SessionEntry =
  // `session` is the agent's own id, which resumes it. Spools of version 1 say no abilities.
  | { kind: 'opened'; session: string; protection: Protection; abilities?: AgentAbilities }
  // As the connection told it (AgentEvent). Its session is the agent's too, or a subagent's.
  | { kind: 'event'; session: string | null; record: AgentRecord }
  // The person picked another model or effort. Both are what the session is on now, in the agent's own
  // words, and what a resume asks for.
  | { kind: 'chosen'; model: string | null; effort: string | null }
  | { kind: 'closed'; reason: ClosedReason; detail?: string };
export type SessionLine = { order: number; time: string } & SessionEntry;
