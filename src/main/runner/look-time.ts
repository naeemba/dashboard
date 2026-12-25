import type { AgentRecord, SessionState } from '../../shared/agents/agent-record';

// Whether what the agent just said is a time to look at what it changed (turn-check.ts): its turn began or
// ended, or work it left in the background did. A turn that begins is one, as something can have changed
// since the last look with nobody there to tell of it. During a turn its end is waited for.
//
// `before` is the session's own state until this record; `isOwn` is false for a subagent's record.
export function isTimeToLook(record: AgentRecord, before: SessionState, isOwn: boolean): boolean {
  const isInTurn = before === 'running' || before === 'needs-you';
  // An answered question makes it running again, in the same turn.
  if (record.kind === 'state' && isOwn) return record.state === 'idle' || (record.state === 'running' && !isInTurn);
  if (isInTurn) return false;
  if (record.kind === 'terminal') return record.exit != null;
  return (record.kind === 'child' || record.kind === 'state') && record.state != null && record.state !== 'running';
}
