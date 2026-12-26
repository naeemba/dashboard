import { isRecord } from '../app/is-record';

// An agent, by its recipe's id, and a model in that agent's own words. Null is the agent's own choice, which
// one that needs a model named is refused with.
export type AgentPick = { agent: string; model: string | null };

export const isAgentPick = (value: unknown): value is AgentPick => isRecord(value) && typeof value.agent === 'string' && value.agent !== ''
  && (value.model === null || (typeof value.model === 'string' && value.model !== ''));
