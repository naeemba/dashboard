import type { AgentAbilities } from '../../../shared/agents/agent-record';

// What a session is told, part by part. The app makes the parts, and the runner leaves out each one whose
// ability the session turns out not to have: only the started agent says what it can do, and only its start
// says whether a sandbox holds it.
export type SessionAbility = keyof AgentAbilities | 'sandbox';
export type InstructionPart = { text: string; needs?: SessionAbility };

export const instructionText = (parts: readonly InstructionPart[], has: Record<SessionAbility, boolean>): string =>
  parts.filter(({ needs }) => needs === undefined || has[needs]).map(({ text }) => text).join('\n\n');
