import { registeredJob, type JobResult } from '../jobs/job-result';
import type { ChatEntry } from './chat-transcript';

// A job on the Claude screen is one card (docs/chat): the tool call that registered it, kept live, which
// takes the job's result when it is typed in. A result whose registration is not in this conversation,
// one registered from a terminal or before a resume, is a card of its own.

type ToolEntry = Extract<ChatEntry, { kind: 'tool' }>;

// The job a tool call registered: a command (`job run`) or the job_run tool whose answer names one.
export function registeredBy(entry: ToolEntry): string | null {
  const asked = entry.name === 'Bash' || entry.name.endsWith('job_run');
  return asked && entry.result && !entry.result.isError ? registeredJob(entry.result.text) : null;
}

// The entries with the result given to the call that registered its job, the latest one, or null when no
// call in them did.
export function withJobResult(entries: ChatEntry[], result: JobResult): ChatEntry[] | null {
  const at = entries.findLastIndex((entry) => entry.kind === 'tool' && registeredBy(entry) === result.id);
  if (at === -1) return null;
  return entries.map((entry, index) => (index === at ? { ...entry, job: result } as ChatEntry : entry));
}

// What the screen draws of a conversation: everything but a result a registration card took, which is
// kept in the transcript only to mark where its turn starts, for /copy and the context levels.
export function screenEntries(entries: ChatEntry[]): ChatEntry[] {
  return entries.some(isDrawnOnCall) ? entries.filter((entry) => !isDrawnOnCall(entry)) : entries;
}

const isDrawnOnCall = (entry: ChatEntry) => entry.kind === 'event' && entry.drawnOnCall === true;
