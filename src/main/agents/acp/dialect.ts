import type * as version2 from '@agentclientprotocol/sdk/experimental/v2/unstable';
import type { AgentAbilities } from '../../../shared/agents/agent-record';

// What differs between the two versions of ACP. Each version hands over what came in as version 2 says
// it, and records.ts turns that into our records, so version 1 is translated once and not twice.
export type AcpDialect = {
  version: 1 | 2;
  // The answer to a prompt ends the turn. Otherwise it only says the message was taken in.
  answerEndsTurn: boolean;
  abilities(initialized: Record<string, unknown>): AgentAbilities;
  // Who answered, as the agent says it: for the log, never for a decision.
  identity(initialized: Record<string, unknown>): unknown;
  tools(tools: ToolProgram[]): unknown[];
  resume(replay: boolean): { method: string; params: Record<string, unknown> };
  optionValue(value: string | boolean): Record<string, unknown>;
  // One per session: version 1 names no message, so the reader has to remember which one is open.
  updateReader(): (update: Record<string, unknown>) => Version2Update;
  permission(params: Record<string, unknown>): Version2Permission;
};

// The fields the kit promises are what an agent should send, not what it did: records.ts checks.
export type Version2Update = version2.SessionUpdate;
export type Version2Permission = version2.RequestPermissionRequest;

// A program that gives the agent tools, spoken to over MCP. `command` is an absolute path: version 2
// refuses any other.
export type ToolProgram = { name: string; command: string; arguments: string[]; variables: Record<string, string> };

export const programFields = (tool: ToolProgram): { name: string; command: string; args: string[]; env: { name: string; value: string }[] } => ({
  name: tool.name,
  command: tool.command,
  args: tool.arguments,
  env: Object.entries(tool.variables).map(([name, value]) => ({ name, value })),
});
